import logging
from typing import Optional
from fastapi import APIRouter, HTTPException, UploadFile, File, Form
from backend.services.holographic_scanner import run_holographic_resume_scan
from backend.services.resume_parser import extract_text_from_file_bytes
from backend.schemas.holographic import HolographicScanRequest, HolographicScanResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/holographic", tags=["Holographic AI Resume Scanner"])

@router.post("/scan-text", response_model=HolographicScanResponse)
def scan_resume_text(request: HolographicScanRequest):
    try:
        result = run_holographic_resume_scan(request.resume_text, request.jd_text)
        return HolographicScanResponse(**result)
    except ValueError as ve:
        logger.warning(f"Holographic scan validation error: {ve}")
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        logger.error(f"Holographic scan failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to execute holographic AI scan.")

@router.post("/scan-file", response_model=HolographicScanResponse)
async def scan_resume_file(
    file: UploadFile = File(...),
    jd_text: Optional[str] = Form(None)
):
    filename = file.filename or ""
    lower_fn = filename.lower()
    
    if not (lower_fn.endswith(".pdf") or lower_fn.endswith(".docx") or lower_fn.endswith(".txt")):
        raise HTTPException(
            status_code=400,
            detail="Unsupported file format. Please upload a .PDF or .DOCX resume document."
        )

    MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB limit
    if file.size and file.size > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="File size exceeds the 10MB limit. Please upload a smaller document."
        )

    try:
        file_bytes = await file.read(MAX_FILE_SIZE + 1)
        if len(file_bytes) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=400,
                detail="File size exceeds the 10MB limit. Please upload a smaller document."
            )
        extracted_text = extract_text_from_file_bytes(file_bytes, filename)
        
        if not extracted_text or len(extracted_text.strip()) < 20:
            if lower_fn.endswith(".pdf"):
                raise HTTPException(
                    status_code=400,
                    detail="This PDF doesn't contain readable resume text. Please ensure the file contains selectable text and is not an image-only or scanned document."
                )
            raise HTTPException(
                status_code=400,
                detail="Unable to read this resume. Possible reasons include a corrupted file, unsupported document structure, or extraction failure."
            )

        result = run_holographic_resume_scan(extracted_text, jd_text)
        return HolographicScanResponse(**result)
    except HTTPException:
        raise
    except ValueError as ve:
        logger.warning(f"File validation error: {ve}")
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        logger.error(f"Holographic file scan failed: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail="Failed to process and analyze resume document.")
