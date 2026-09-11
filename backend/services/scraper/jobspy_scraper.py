import sys
import json
import logging
import subprocess
from typing import List, Dict, Any
from backend.services.scraper.base import normalize_job_dict

logger = logging.getLogger(__name__)

def run_jobspy_scrape(
    search_term: str = "Software Engineer",
    location: str = "India",
    results_wanted: int = 15,
    selected_sites: List[str] = None,
    is_remote: bool = False,
    timeout_seconds: int = 25
) -> List[Dict[str, Any]]:
    if not selected_sites:
        selected_sites = ["linkedin", "indeed", "glassdoor", "google"]

    valid_sites = [s.lower() for s in selected_sites if s.lower() in ["linkedin", "indeed", "glassdoor", "google", "zip_recruiter"]]
    if not valid_sites:
        valid_sites = ["linkedin", "google"]

    results_limit = min(max(1, results_wanted), 30)

    worker_script = f"""
import json, sys
from jobspy import scrape_jobs
try:
    df = scrape_jobs(
        site_name={json.dumps(valid_sites)},
        search_term={json.dumps(search_term)},
        location={json.dumps(location)},
        results_wanted={results_limit},
        hours_old=168,
        is_remote={is_remote}
    )
    if df is not None and not df.empty:
        print("JOBSPY_DATA:" + df.to_json(orient="records"))
    else:
        print("JOBSPY_DATA:[]")
except Exception as e:
    print("JOBSPY_ERR:" + str(e), file=sys.stderr)
"""

    try:
        proc = subprocess.run(
            [sys.executable, "-c", worker_script],
            capture_output=True,
            text=True,
            timeout=timeout_seconds
        )

        if proc.returncode == 0 and "JOBSPY_DATA:" in proc.stdout:
            raw_json = proc.stdout.split("JOBSPY_DATA:")[1].strip()
            records = json.loads(raw_json)
            normalized_jobs = [normalize_job_dict(r) for r in records]
            logger.info(f"JobSpy successfully returned {len(normalized_jobs)} raw jobs for query '{search_term}' in '{location}'")
            return normalized_jobs
        else:
            logger.warning(f"JobSpy subprocess finished with return code {proc.returncode}. Stderr: {proc.stderr[:200]}")
    except subprocess.TimeoutExpired:
        logger.warning(f"JobSpy scrape timed out after {timeout_seconds}s for query '{search_term}'")
    except Exception as e:
        logger.error(f"JobSpy scrape error: {e}")

    return []
