from typing import List, Dict, Any
from backend.services.scraper.base import normalize_job_dict, deduplicate_jobs
from backend.services.scraper.jobspy_scraper import run_jobspy_scrape
from backend.services.scraper.direct_scraper import run_direct_linkedin_scrape

def execute_job_search(
    search_term: str = "Software Engineer",
    location: str = "India",
    count: int = 10,
    selected_sites: List[str] = None,
    is_remote: bool = False
) -> List[Dict[str, Any]]:
    all_jobs = []

    # 1. Run JobSpy multi-source scraper
    jobspy_results = run_jobspy_scrape(
        search_term=search_term,
        location=location,
        results_wanted=count,
        selected_sites=selected_sites,
        is_remote=is_remote,
        timeout_seconds=20
    )
    if jobspy_results:
        all_jobs.extend(jobspy_results)

    # 2. If results are below requested count, supplement with direct live LinkedIn guest
    if len(all_jobs) < count:
        direct_results = run_direct_linkedin_scrape(
            search_term=search_term,
            location=location,
            limit=count - len(all_jobs)
        )
        all_jobs.extend(direct_results)

    # 3. Deduplicate and normalize
    cleaned = deduplicate_jobs(all_jobs)
    return cleaned[:count]
