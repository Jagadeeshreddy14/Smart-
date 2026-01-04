from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
import asyncio
from resume_parser import parse_resume_with_ai
from matching_engine import calculate_match_score, generate_recommendations
from anti_cheat import calculate_cheating_probability

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key')
JWT_ALGORITHM = 'HS256'
JWT_EXPIRATION_HOURS = 24

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

app = FastAPI()
api_router = APIRouter(prefix="/api")

@api_router.get("/")
async def root():
    return {"message": "HirePro API is running", "status": "ok"}

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    role: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class TokenResponse(BaseModel):
    token: str
    user: User

class Resume(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    candidate_id: str
    file_name: str
    parsed_text: str
    skills: List[str]
    experience_years: Optional[int] = 0
    education: Optional[str] = ""
    upload_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Job(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    recruiter_id: str
    title: str
    description: str
    required_skills: List[str]
    experience_required: int
    status: str = "active"
    created_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class JobCreate(BaseModel):
    title: str
    description: str
    required_skills: List[str]
    experience_required: int

class Assessment(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    recruiter_id: str
    title: str
    description: str
    questions: List[Dict[str, Any]]
    duration_minutes: int
    passing_score: int
    created_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class AssessmentCreate(BaseModel):
    title: str
    description: str
    questions: List[Dict[str, Any]]
    duration_minutes: int
    passing_score: int

class TestSession(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    candidate_id: str
    assessment_id: str
    start_time: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    end_time: Optional[datetime] = None
    answers: List[Dict[str, Any]] = []
    score: Optional[int] = None
    tab_switches: int = 0
    face_detection_logs: List[Dict[str, Any]] = []
    cheating_probability: Optional[float] = None
    status: str = "in_progress"

class TestSessionStart(BaseModel):
    assessment_id: str

class TestSessionSubmit(BaseModel):
    session_id: str
    answers: List[Dict[str, Any]]

class EventLog(BaseModel):
    session_id: str
    event_type: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    data: Optional[Dict[str, Any]] = {}

class Application(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    candidate_id: str
    job_id: str
    resume_id: str
    match_score: float
    status: str = "pending"
    applied_date: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class ApplicationCreate(BaseModel):
    job_id: str
    resume_id: str

def create_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("user_id")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid token")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid token")

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed_password = pwd_context.hash(user_data.password)
    user = User(
        email=user_data.email,
        name=user_data.name,
        role=user_data.role
    )
    
    user_dict = user.model_dump()
    user_dict["password_hash"] = hashed_password
    user_dict["created_at"] = user_dict["created_at"].isoformat()
    
    await db.users.insert_one(user_dict)
    
    token = create_token(user.id, user.email, user.role)
    return TokenResponse(token=token, user=user)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user_doc = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if not pwd_context.verify(credentials.password, user_doc["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    user = User(**{k: v for k, v in user_doc.items() if k != "password_hash"})
    token = create_token(user.id, user.email, user.role)
    return TokenResponse(token=token, user=user)

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

@api_router.post("/resumes/upload")
async def upload_resume(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "candidate":
        raise HTTPException(status_code=403, detail="Only candidates can upload resumes")
    
    if not file.filename.endswith('.pdf'):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
    
    upload_dir = Path("/tmp/resumes")
    upload_dir.mkdir(exist_ok=True)
    file_path = upload_dir / f"{uuid.uuid4()}_{file.filename}"
    
    content = await file.read()
    with open(file_path, "wb") as f:
        f.write(content)
    
    parsed_data = await parse_resume_with_ai(str(file_path))
    
    resume = Resume(
        candidate_id=current_user.id,
        file_name=file.filename,
        parsed_text=parsed_data["text"],
        skills=parsed_data["skills"],
        experience_years=parsed_data.get("experience_years", 0),
        education=parsed_data.get("education", "")
    )
    
    resume_dict = resume.model_dump()
    resume_dict["upload_date"] = resume_dict["upload_date"].isoformat()
    await db.resumes.insert_one(resume_dict)
    
    return {"message": "Resume uploaded successfully", "resume_id": resume.id, "skills": resume.skills}

@api_router.get("/resumes/my-resumes")
async def get_my_resumes(current_user: User = Depends(get_current_user)):
    if current_user.role != "candidate":
        raise HTTPException(status_code=403, detail="Only candidates can view resumes")
    
    resumes = await db.resumes.find({"candidate_id": current_user.id}, {"_id": 0}).to_list(100)
    return resumes

@api_router.post("/jobs", response_model=Job)
async def create_job(job_data: JobCreate, current_user: User = Depends(get_current_user)):
    if current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Only recruiters can create jobs")
    
    job = Job(
        recruiter_id=current_user.id,
        title=job_data.title,
        description=job_data.description,
        required_skills=job_data.required_skills,
        experience_required=job_data.experience_required
    )
    
    job_dict = job.model_dump()
    job_dict["created_date"] = job_dict["created_date"].isoformat()
    await db.jobs.insert_one(job_dict)
    
    return job

@api_router.get("/jobs")
async def get_jobs(current_user: User = Depends(get_current_user)):
    if current_user.role == "recruiter":
        jobs = await db.jobs.find({"recruiter_id": current_user.id}, {"_id": 0}).to_list(100)
    else:
        jobs = await db.jobs.find({"status": "active"}, {"_id": 0}).to_list(100)
    return jobs

@api_router.get("/jobs/{job_id}")
async def get_job(job_id: str, current_user: User = Depends(get_current_user)):
    job = await db.jobs.find_one({"id": job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job

@api_router.put("/jobs/{job_id}")
async def update_job(job_id: str, job_data: JobCreate, current_user: User = Depends(get_current_user)):
    if current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Only recruiters can update jobs")
    
    job = await db.jobs.find_one({"id": job_id, "recruiter_id": current_user.id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    await db.jobs.update_one(
        {"id": job_id},
        {"$set": job_data.model_dump()}
    )
    return {"message": "Job updated successfully"}

@api_router.post("/assessments", response_model=Assessment)
async def create_assessment(assessment_data: AssessmentCreate, current_user: User = Depends(get_current_user)):
    if current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Only recruiters can create assessments")
    
    assessment = Assessment(
        recruiter_id=current_user.id,
        title=assessment_data.title,
        description=assessment_data.description,
        questions=assessment_data.questions,
        duration_minutes=assessment_data.duration_minutes,
        passing_score=assessment_data.passing_score
    )
    
    assessment_dict = assessment.model_dump()
    assessment_dict["created_date"] = assessment_dict["created_date"].isoformat()
    await db.assessments.insert_one(assessment_dict)
    
    return assessment

@api_router.get("/assessments")
async def get_assessments(current_user: User = Depends(get_current_user)):
    if current_user.role == "recruiter":
        assessments = await db.assessments.find({"recruiter_id": current_user.id}, {"_id": 0}).to_list(100)
    else:
        assessments = await db.assessments.find({}, {"_id": 0, "questions": 0}).to_list(100)
    return assessments

@api_router.get("/assessments/{assessment_id}")
async def get_assessment(assessment_id: str, current_user: User = Depends(get_current_user)):
    assessment = await db.assessments.find_one({"id": assessment_id}, {"_id": 0})
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")
    return assessment

@api_router.post("/test-sessions/start")
async def start_test_session(session_data: TestSessionStart, current_user: User = Depends(get_current_user)):
    if current_user.role != "candidate":
        raise HTTPException(status_code=403, detail="Only candidates can start tests")
    
    assessment = await db.assessments.find_one({"id": session_data.assessment_id}, {"_id": 0})
    if not assessment:
        raise HTTPException(status_code=404, detail="Assessment not found")
    
    session = TestSession(
        candidate_id=current_user.id,
        assessment_id=session_data.assessment_id
    )
    
    session_dict = session.model_dump()
    session_dict["start_time"] = session_dict["start_time"].isoformat()
    await db.test_sessions.insert_one(session_dict)
    
    return {"session_id": session.id, "assessment": assessment}

@api_router.post("/test-sessions/submit")
async def submit_test_session(submission: TestSessionSubmit, current_user: User = Depends(get_current_user)):
    if current_user.role != "candidate":
        raise HTTPException(status_code=403, detail="Only candidates can submit tests")
    
    session = await db.test_sessions.find_one({"id": submission.session_id, "candidate_id": current_user.id}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=404, detail="Test session not found")
    
    assessment = await db.assessments.find_one({"id": session["assessment_id"]}, {"_id": 0})
    
    score = 0
    for i, answer in enumerate(submission.answers):
        if i < len(assessment["questions"]):
            question = assessment["questions"][i]
            if question.get("correct_answer") == answer.get("answer"):
                score += 1
    
    total_questions = len(assessment["questions"])
    score_percentage = int((score / total_questions) * 100) if total_questions > 0 else 0
    
    cheating_prob = calculate_cheating_probability(
        session["tab_switches"],
        len(session.get("face_detection_logs", []))
    )
    
    await db.test_sessions.update_one(
        {"id": submission.session_id},
        {"$set": {
            "answers": submission.answers,
            "score": score_percentage,
            "end_time": datetime.now(timezone.utc).isoformat(),
            "cheating_probability": cheating_prob,
            "status": "completed"
        }}
    )
    
    return {
        "score": score_percentage,
        "cheating_probability": cheating_prob,
        "passed": score_percentage >= assessment["passing_score"]
    }

@api_router.post("/test-sessions/log-event")
async def log_event(event: EventLog, current_user: User = Depends(get_current_user)):
    if current_user.role != "candidate":
        raise HTTPException(status_code=403, detail="Only candidates can log events")
    
    session = await db.test_sessions.find_one({"id": event.session_id, "candidate_id": current_user.id}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=404, detail="Test session not found")
    
    if event.event_type == "tab_switch":
        await db.test_sessions.update_one(
            {"id": event.session_id},
            {"$inc": {"tab_switches": 1}}
        )
    elif event.event_type == "face_not_detected":
        log_entry = {"timestamp": event.timestamp.isoformat(), "data": event.data}
        await db.test_sessions.update_one(
            {"id": event.session_id},
            {"$push": {"face_detection_logs": log_entry}}
        )
    
    return {"message": "Event logged successfully"}

@api_router.post("/applications/apply")
async def apply_for_job(application_data: ApplicationCreate, current_user: User = Depends(get_current_user)):
    if current_user.role != "candidate":
        raise HTTPException(status_code=403, detail="Only candidates can apply for jobs")
    
    job = await db.jobs.find_one({"id": application_data.job_id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    resume = await db.resumes.find_one({"id": application_data.resume_id, "candidate_id": current_user.id}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    existing = await db.applications.find_one({
        "candidate_id": current_user.id,
        "job_id": application_data.job_id
    }, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Already applied for this job")
    
    match_score = calculate_match_score(resume["skills"], job["required_skills"])
    
    application = Application(
        candidate_id=current_user.id,
        job_id=application_data.job_id,
        resume_id=application_data.resume_id,
        match_score=match_score
    )
    
    application_dict = application.model_dump()
    application_dict["applied_date"] = application_dict["applied_date"].isoformat()
    await db.applications.insert_one(application_dict)
    
    return {"message": "Application submitted successfully", "match_score": match_score}

@api_router.get("/applications/my-applications")
async def get_my_applications(current_user: User = Depends(get_current_user)):
    if current_user.role != "candidate":
        raise HTTPException(status_code=403, detail="Only candidates can view applications")
    
    applications = await db.applications.find({"candidate_id": current_user.id}, {"_id": 0}).to_list(100)
    
    for app in applications:
        job = await db.jobs.find_one({"id": app["job_id"]}, {"_id": 0})
        app["job"] = job
    
    return applications

@api_router.get("/applications/job/{job_id}")
async def get_job_applications(job_id: str, current_user: User = Depends(get_current_user)):
    if current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Only recruiters can view applications")
    
    job = await db.jobs.find_one({"id": job_id, "recruiter_id": current_user.id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    applications = await db.applications.find({"job_id": job_id}, {"_id": 0}).to_list(100)
    
    for app in applications:
        candidate = await db.users.find_one({"id": app["candidate_id"]}, {"_id": 0, "password_hash": 0})
        resume = await db.resumes.find_one({"id": app["resume_id"]}, {"_id": 0})
        test_sessions = await db.test_sessions.find({"candidate_id": app["candidate_id"], "status": "completed"}, {"_id": 0}).to_list(10)
        
        app["candidate"] = candidate
        app["resume"] = resume
        app["test_sessions"] = test_sessions
    
    applications.sort(key=lambda x: x["match_score"], reverse=True)
    return applications

@api_router.get("/analytics/recruiter-dashboard")
async def get_recruiter_analytics(current_user: User = Depends(get_current_user)):
    if current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Only recruiters can view analytics")
    
    jobs = await db.jobs.find({"recruiter_id": current_user.id}, {"_id": 0}).to_list(100)
    job_ids = [job["id"] for job in jobs]
    
    applications = await db.applications.find({"job_id": {"$in": job_ids}}, {"_id": 0}).to_list(1000)
    test_sessions = await db.test_sessions.find({"status": "completed"}, {"_id": 0}).to_list(1000)
    
    total_applications = len(applications)
    avg_match_score = sum(app["match_score"] for app in applications) / total_applications if total_applications > 0 else 0
    
    high_cheating = sum(1 for session in test_sessions if session.get("cheating_probability", 0) > 0.5)
    
    top_candidates = sorted(applications, key=lambda x: x["match_score"], reverse=True)[:10]
    
    for candidate in top_candidates:
        user = await db.users.find_one({"id": candidate["candidate_id"]}, {"_id": 0, "password_hash": 0})
        candidate["candidate_name"] = user.get("name", "Unknown")
    
    return {
        "total_jobs": len(jobs),
        "total_applications": total_applications,
        "avg_match_score": round(avg_match_score, 2),
        "high_cheating_count": high_cheating,
        "top_candidates": top_candidates
    }

@api_router.get("/recommendations/jobs-for-candidate")
async def get_job_recommendations(current_user: User = Depends(get_current_user)):
    if current_user.role != "candidate":
        raise HTTPException(status_code=403, detail="Only candidates can get recommendations")
    
    resumes = await db.resumes.find({"candidate_id": current_user.id}, {"_id": 0}).to_list(10)
    if not resumes:
        return []
    
    latest_resume = max(resumes, key=lambda x: x["upload_date"])
    candidate_skills = latest_resume["skills"]
    
    jobs = await db.jobs.find({"status": "active"}, {"_id": 0}).to_list(100)
    
    recommendations = generate_recommendations(candidate_skills, jobs)
    return recommendations[:10]

@api_router.get("/recommendations/candidates-for-job/{job_id}")
async def get_candidate_recommendations(job_id: str, current_user: User = Depends(get_current_user)):
    if current_user.role != "recruiter":
        raise HTTPException(status_code=403, detail="Only recruiters can get recommendations")
    
    job = await db.jobs.find_one({"id": job_id, "recruiter_id": current_user.id}, {"_id": 0})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    
    resumes = await db.resumes.find({}, {"_id": 0}).to_list(1000)
    
    candidates = []
    for resume in resumes:
        match_score = calculate_match_score(resume["skills"], job["required_skills"])
        if match_score > 0.3:
            user = await db.users.find_one({"id": resume["candidate_id"]}, {"_id": 0, "password_hash": 0})
            candidates.append({
                "candidate": user,
                "resume": resume,
                "match_score": match_score
            })
    
    candidates.sort(key=lambda x: x["match_score"], reverse=True)
    return candidates[:20]

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()