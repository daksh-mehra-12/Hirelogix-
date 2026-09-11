import re
import hashlib
import logging
from datetime import datetime, timezone
from typing import List, Dict, Any, Optional
from urllib.parse import urlparse, quote

logger = logging.getLogger(__name__)

def normalize_text(text: Optional[str], default: str = "Not Available") -> str:
    if text is None:
        return default
    s = str(text).strip()
    if not s or s.lower() in ("nan", "none", "null", "not available", "n/a"):
        return default
    # Collapse multiple whitespaces
    return re.sub(r"\s+", " ", s)

def normalize_company_name(name: Optional[str]) -> str:
    clean = normalize_text(name, "Technology Enterprise")
    # Strip common business suffixes for deduplication keying
    normalized = re.sub(r"\b(Inc|LLC|Ltd|Limited|Corp|Corporation|Pvt|Private|GmbH|Co)\b[\.,]?", "", clean, flags=re.IGNORECASE).strip()
    return normalized if normalized else clean

def normalize_job_title(title: Optional[str]) -> str:
    clean = normalize_text(title, "Software Engineer")
    return clean

def normalize_location(loc: Optional[str], default: str = "India") -> str:
    return normalize_text(loc, default)

def normalize_url(url: Optional[str]) -> str:
    if not url:
        return ""
    clean = str(url).strip()
    if not clean or clean.lower() in ("nan", "none", "not available", "#", ""):
        return ""
    if not clean.startswith(("http://", "https://")):
        clean = "https://" + clean.lstrip("/")

    try:
        parsed = urlparse(clean)
        scheme = "https"
        netloc = parsed.netloc.lower()
        if netloc.startswith("www."):
            netloc = netloc[4:]
        path = parsed.path.rstrip("/")
        # Remove tracking query parameters (e.g., utm_*, refId, trackingId)
        return f"{scheme}://{netloc}{path}"
    except Exception as ex:
        logger.debug(f"URL canonicalization exception: {ex}")
        return clean.rstrip("/")

def format_salary(min_amount: Any, max_amount: Any, currency: Optional[str] = "INR", default: str = "Not Publicly Available") -> str:
    curr = currency or "INR"
    if min_amount is not None and max_amount is not None:
        try:
            min_val = int(float(min_amount))
            max_val = int(float(max_amount))
            if min_val > 0 and max_val > 0:
                if curr.upper() == "USD":
                    return f"${min_val:,} - ${max_val:,} / yr"
                elif curr.upper() == "INR":
                    if max_val >= 100000:
                        return f"₹{min_val/100000:.1f}L - ₹{max_val/100000:.1f}L / yr"
                    return f"₹{min_val:,} - ₹{max_val:,}"
                return f"{curr} {min_val:,} - {max_val:,}"
        except (ValueError, TypeError) as ex:
            logger.debug(f"Salary format normalization notice: {ex}")
    return default

def generate_job_id(company: str, title: str, location: str, url: str) -> str:
    raw = f"{company.lower()}_{title.lower()}_{location.lower()}_{url.lower()}"
    return f"job_{hashlib.sha256(raw.encode('utf-8')).hexdigest()[:16]}"

def normalize_job_dict(raw: Dict[str, Any]) -> Dict[str, Any]:
    title = normalize_job_title(raw.get("title"))
    company = normalize_text(raw.get("company"), "Tech Company")
    location = normalize_location(raw.get("location"))
    raw_url = raw.get("job_url") or raw.get("url") or raw.get("source_url") or ""
    canonical_url = normalize_url(raw_url)
    
    if not canonical_url:
        canonical_url = f"https://www.google.com/search?q={quote(company)}+{quote(title)}+{quote(location)}+careers+apply"

    salary = raw.get("salary")
    if not salary or salary == "Not Publicly Available":
        salary = format_salary(raw.get("min_amount"), raw.get("max_amount"), raw.get("currency", "INR"))

    job_id = raw.get("id") or generate_job_id(company, title, location, canonical_url)

    is_remote = bool(raw.get("is_remote")) or "remote" in location.lower() or "remote" in title.lower()

    description = normalize_text(raw.get("description"), f"Active software engineering opportunity at {company} for {title} in {location}.")

    company_logo = normalize_url(raw.get("company_logo") or raw.get("logo_url") or raw.get("company_logo_url") or "")

    return {
        "id": job_id,
        "title": title,
        "company": company,
        "company_logo": company_logo,
        "location": location,
        "description": description,
        "salary": salary,
        "employment_type": normalize_text(raw.get("job_type"), "Full-Time"),
        "site": normalize_text(raw.get("site"), "Web").capitalize(),
        "job_url": canonical_url,
        "canonical_url": canonical_url,
        "is_remote": is_remote,
        "skills": raw.get("skills") or [],
        "match_score": int(raw.get("match_score") or 0),
        "matching_skills": raw.get("matching_skills") or [],
        "missing_skills": raw.get("missing_skills") or [],
        "saved": bool(raw.get("saved", False)),
        "applied": bool(raw.get("applied", False)),
        "status": raw.get("status") or "Saved",
        "scraped_at": datetime.now(timezone.utc).isoformat()
    }

def deduplicate_jobs(jobs: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    seen_keys = set()
    seen_urls = set()
    deduped = []

    for j in jobs:
        comp_norm = normalize_company_name(j.get("company", ""))
        title_norm = normalize_job_title(j.get("title", "")).lower()
        loc_norm = normalize_location(j.get("location", "")).lower()
        
        comp_key = f"{comp_norm}_{title_norm}_{loc_norm}"
        url_key = j.get("canonical_url", "")

        if comp_key in seen_keys:
            continue
        if url_key and url_key in seen_urls and not url_key.startswith("https://www.google.com/search"):
            continue

        seen_keys.add(comp_key)
        if url_key:
            seen_urls.add(url_key)
        deduped.append(j)

    return deduped
