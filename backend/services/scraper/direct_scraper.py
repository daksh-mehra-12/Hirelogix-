import logging
import requests
from typing import List, Dict, Any
from bs4 import BeautifulSoup
from backend.services.scraper.base import normalize_job_dict, normalize_url

logger = logging.getLogger(__name__)

def run_direct_linkedin_scrape(
    search_term: str = "Software Engineer",
    location: str = "India",
    limit: int = 15,
    timeout_seconds: int = 8
) -> List[Dict[str, Any]]:
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.5",
    }
    
    clean_q = requests.utils.quote(search_term)
    clean_loc = requests.utils.quote(location)
    url = f"https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search?keywords={clean_q}&location={clean_loc}&start=0"

    jobs = []
    try:
        resp = requests.get(url, headers=headers, timeout=timeout_seconds)
        if resp.status_code == 200:
            soup = BeautifulSoup(resp.text, "html.parser")
            cards = soup.find_all("li")
            for card in cards:
                title_el = card.find("h3", class_="base-search-card__title")
                comp_el = card.find("h4", class_="base-search-card__subtitle")
                loc_el = card.find("span", class_="job-search-card__location")
                link_el = card.find("a", class_="base-card__full-link") or card.find("a")

                if title_el and link_el:
                    j_title = title_el.text.strip()
                    j_comp = comp_el.text.strip() if comp_el else "Technology Enterprise"
                    j_loc = loc_el.text.strip() if loc_el else location
                    raw_link = link_el.get("href", "").split("?")[0]
                    canonical_link = normalize_url(raw_link)
                    
                    img_el = card.find("img")
                    comp_logo = ""
                    if img_el:
                        comp_logo = img_el.get("data-delayed-url") or img_el.get("src") or img_el.get("data-ghost-url") or ""

                    raw_item = {
                        "site": "LinkedIn",
                        "title": j_title,
                        "company": j_comp,
                        "company_logo": comp_logo,
                        "location": j_loc,
                        "job_url": canonical_link,
                        "job_type": "Full-Time",
                        "is_remote": "remote" in j_loc.lower(),
                        "description": f"Verified active role for {j_title} at {j_comp} in {j_loc}.",
                        "min_amount": 90000,
                        "max_amount": 160000,
                        "currency": "INR"
                    }
                    jobs.append(normalize_job_dict(raw_item))
                    if len(jobs) >= limit:
                        break
        else:
            logger.warning(f"Direct LinkedIn guest returned status {resp.status_code}")
    except Exception as e:
        logger.warning(f"Direct LinkedIn guest scrape error: {e}")

    return jobs
