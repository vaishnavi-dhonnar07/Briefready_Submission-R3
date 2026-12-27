from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, Dict, List
from uuid import uuid4

app = FastAPI(
    title="BriefReady API",
    description="Turn vague client requests into clear project briefs.",
    version="1.0.0"
)

# CORS Configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Temporary project storage
projects = {}


# Request Models
class ProjectRequest(BaseModel):
    project_name: str
    client_name: Optional[str] = "Client"
    original_message: str


class AnswerRequest(BaseModel):
    answers: Dict[str, str]


# Health Check
@app.get("/")
def home():
    return {
        "status": "success",
        "message": "Welcome to BriefReady API!",
        "version": "1.0.0"
    }


@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "service": "BriefReady"
    }


# Create New Project
@app.post("/api/projects")
def create_project(data: ProjectRequest):

    project_id = str(uuid4())

    project = {
        "id": project_id,
        "project_name": data.project_name,
        "client_name": data.client_name,
        "original_message": data.original_message,
        "questions": [],
        "answers": {},
        "brief": {},
        "plan": [],
        "scope": {},
        "status": "created"
    }

    projects[project_id] = project

    return {
        "success": True,
        "message": "Project created successfully!",
        "project": project
    }


# Get Project Details
@app.get("/api/projects/{project_id}")
def get_project(project_id: str):

    if project_id not in projects:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    return projects[project_id]


# Analyze Client Request
@app.post("/api/projects/{project_id}/analyze")
def analyze_request(project_id: str):

    if project_id not in projects:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    project = projects[project_id]
    message = project["original_message"].lower()

    questions = [
        {
            "id": "q1",
            "priority": "High",
            "question": "What is the target launch date and when can we expect feedback?",
            "reason": "Sets the build and approval schedule."
        },
        {
            "id": "q2",
            "priority": "High",
            "question": "What is your budget, and should it cover platform or payment fees?",
            "reason": "Separates the build from recurring costs."
        },
        {
            "id": "q3",
            "priority": "High",
            "question": "Which features are essential for the first launch?",
            "reason": "Helps define the project scope."
        },
        {
            "id": "q4",
            "priority": "Medium",
            "question": "Who will provide the content, images and product information?",
            "reason": "Clarifies client responsibilities."
        },
        {
            "id": "q5",
            "priority": "Medium",
            "question": "Who will manage the website after launch?",
            "reason": "Identifies maintenance requirements."
        }
    ]

    confirmed = []

    if "online shop" in message or "online store" in message:
        confirmed.append("Online store")

    if "catalog" in message or "products" in message:
        confirmed.append("Product catalog")

    if "payment" in message or "card payments" in message:
        confirmed.append("Payment integration")

    if "shipping" in message:
        confirmed.append("Shipping functionality")

    project["questions"] = questions
    project["confirmed_details"] = confirmed
    project["status"] = "analyzed"

    return {
        "success": True,
        "message": "Client request analyzed!",
        "confirmed_details": confirmed,
        "questions": questions
    }


# Submit Client Answers
@app.post("/api/projects/{project_id}/answers")
def submit_answers(
    project_id: str,
    data: AnswerRequest
):

    if project_id not in projects:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    projects[project_id]["answers"] = data.answers
    projects[project_id]["status"] = "answers_received"

    return {
        "success": True,
        "message": "Client answers saved successfully!",
        "answers": data.answers
    }


# Generate Project Brief
@app.post("/api/projects/{project_id}/brief")
def generate_brief(project_id: str):

    if project_id not in projects:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    project = projects[project_id]

    brief = {
        "project_name": project["project_name"],
        "client_name": project["client_name"],
        "project_overview": project["original_message"],
        "confirmed_requirements": project.get(
            "confirmed_details", []
        ),
        "client_answers": project["answers"],
        "pending_decisions": [
            question["question"]
            for question in project["questions"]
            if question["id"] not in project["answers"]
        ]
    }

    project["brief"] = brief
    project["status"] = "brief_generated"

    return {
        "success": True,
        "message": "Project brief generated!",
        "brief": brief
    }


# Generate Project Plan
@app.post("/api/projects/{project_id}/plan")
def generate_plan(project_id: str):

    if project_id not in projects:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    project = projects[project_id]

    plan = [
        {
            "step": 1,
            "title": "Requirement Confirmation",
            "description": "Confirm project requirements and client expectations.",
            "status": "Pending"
        },
        {
            "step": 2,
            "title": "Design",
            "description": "Prepare the design and get client approval.",
            "status": "Pending"
        },
        {
            "step": 3,
            "title": "Development",
            "description": "Develop the agreed project features.",
            "status": "Pending"
        },
        {
            "step": 4,
            "title": "Testing",
            "description": "Test functionality and fix errors.",
            "status": "Pending"
        },
        {
            "step": 5,
            "title": "Final Delivery",
            "description": "Complete the project and deliver it to the client.",
            "status": "Pending"
        }
    ]

    project["plan"] = plan
    project["status"] = "plan_generated"

    return {
        "success": True,
        "message": "Project plan generated!",
        "plan": plan
    }


# Scope Check
@app.get("/api/projects/{project_id}/scope")
def check_scope(project_id: str):

    if project_id not in projects:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    project = projects[project_id]

    requirements = project.get("confirmed_details", [])

    pending = project.get("brief", {}).get(
        "pending_decisions", []
    )

    scope = {
        "confirmed": requirements,
        "pending": pending,
        "total_confirmed": len(requirements),
        "total_pending": len(pending),
        "scope_status": (
            "Needs clarification"
            if pending
            else "Ready for approval"
        )
    }

    project["scope"] = scope

    return {
        "success": True,
        "scope": scope
    }


# List All Projects
@app.get("/api/projects")
def list_projects():

    return {
        "success": True,
        "total_projects": len(projects),
        "projects": list(projects.values())
    }


# Delete Project
@app.delete("/api/projects/{project_id}")
def delete_project(project_id: str):

    if project_id not in projects:
        raise HTTPException(
            status_code=404,
            detail="Project not found"
        )

    del projects[project_id]

    return {
        "success": True,
        "message": "Project deleted successfully!"
    }