
import json
import os
import re

from http.server import BaseHTTPRequestHandler
from urllib.request import Request, urlopen
from urllib.error import URLError, HTTPError


def respond(handler, status, payload):
    body = json.dumps(payload).encode()

    handler.send_response(status)
    handler.send_header(
        "Content-Type",
        "application/json; charset=utf-8"
    )
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Access-Control-Allow-Headers", "Content-Type")
    handler.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
    handler.end_headers()
    handler.wfile.write(body)


def fallback_analysis(message, title):
    text = message.strip()

    sentences = [
        s.strip()
        for s in re.split(r"(?<=[.!?।])\s+", text)
        if s.strip()
    ]

    requirements = []

    keywords = {
        "online store": [
            "shop", "store", "e-commerce", "ecommerce",
            "दुकान", "ऑनलाइन"
        ],
        "payments": [
            "payment", "checkout", "card", "upi", "भुगतान"
        ],
        "product catalogue": [
            "product", "catalog", "catalogue",
            "products", "उत्पाद"
        ],
        "shipping / delivery": [
            "shipping", "delivery", "dispatch",
            "शिपिंग", "डिलीवरी"
        ],
        "design / branding": [
            "design", "brand", "logo", "instagram",
            "look", "डिजाइन"
        ],
        "mobile experience": [
            "mobile", "responsive", "फोन"
        ],
        "launch date": [
            "launch", "asap", "deadline", "month",
            "date", "लॉन्च", "तारीख"
        ]
    }

    lower = text.lower()

    for label, words in keywords.items():
        if any(word in lower for word in words):
            requirements.append({
                "text": label.title(),
                "status": "mentioned"
            })

    if not requirements:
        requirements = [
            {
                "text": sentence[:150],
                "status": "mentioned"
            }
            for sentence in sentences[:5]
        ]

    questions = [
        {
            "question": "What is the target launch date, and are there any fixed milestones?",
            "priority": "high",
            "reason": "The timeline determines the delivery and approval schedule."
        },
        {
            "question": "What is the approved budget, and what should it include?",
            "priority": "high",
            "reason": "This helps define a realistic scope."
        },
        {
            "question": "Who will provide the content, images, and other project assets?",
            "priority": "medium",
            "reason": "Asset ownership can affect timing and responsibilities."
        },
        {
            "question": "Are there any examples or references that show the style you want?",
            "priority": "medium",
            "reason": "A shared visual direction reduces ambiguity."
        },
        {
            "question": "Who will review the work and give final approval?",
            "priority": "low",
            "reason": "A clear approval process avoids delays."
        }
    ]

    if any(word in lower for word in [
        "shop", "store", "ecommerce", "e-commerce"
    ]):
        questions.insert(2, {
            "question": "How many products and product variations should be included at launch?",
            "priority": "high",
            "reason": "Catalog size affects setup and testing."
        })

    vague = []

    if re.search(
        r"\b(asap|soon|quick|cool|nice|modern|better|simple)\b",
        lower
    ):
        vague.append(
            "Words such as ASAP, cool or modern need measurable examples or dates."
        )

    if not re.search(
        r"\b(\d{1,2}\s?(days?|weeks?|months?)|by\s+\w+|\d{1,2}[/-]\d{1,2})\b",
        lower
    ):
        vague.append("No specific delivery date was detected.")

    if not re.search(
        r"(₹|rs\.?|inr|\$\s?\d|\d+\s?(k|thousand|lakh))",
        lower
    ):
        vague.append("A project budget was not clearly detected.")

    summary = (
        "A first-pass breakdown of the client's request. "
        "Review each item and confirm details with the client."
    )

    return {
        "title": title or "New project",
        "summary": summary,
        "requirements": requirements,
        "vague": vague or [
            "Confirm acceptance criteria and who has final approval."
        ],
        "questions": questions,
        "description": text[:1200]
    }


class handler(BaseHTTPRequestHandler):

    def do_OPTIONS(self):
        respond(self, 200, {})

    def do_POST(self):
        try:
            data = json.loads(
                self.rfile.read(
                    int(self.headers.get("Content-Length", 0))
                ) or b"{}"
            )

            message = str(data.get("message", ""))[:6000]
            title = str(data.get("title", "New project"))[:120]

            if len(message.strip()) < 8:
                return respond(
                    self,
                    400,
                    {"error": "Please enter more detail to analyse."}
                )

            api_key = os.environ.get("OPENAI_API_KEY")

            if not api_key:
                return respond(
                    self,
                    200,
                    fallback_analysis(message, title)
                )

            prompt = """
You are BriefReady, an assistant that converts client requests
into cautious project intake notes.

Return ONLY valid JSON with these keys:
title, summary, requirements, vague, questions, description.

requirements must be an array of objects with:
text, status.

questions must be an array of objects with:
question, priority, reason.

Use the client's language where practical.
Do not invent facts.
Mark only explicit requirements as mentioned.
Clarify missing scope, budget, timeline, assets and approval.
Priorities must be high, medium or low.

This is a draft for human review, not a binding contract.
"""

            payload = {
                "model": os.environ.get(
                    "OPENAI_MODEL",
                    "gpt-4o-mini"
                ),
                "messages": [
                    {
                        "role": "system",
                        "content": prompt
                    },
                    {
                        "role": "user",
                        "content": (
                            "Project: " + title +
                            "\nClient message:\n" + message
                        )
                    }
                ],
                "response_format": {
                    "type": "json_object"
                },
                "temperature": 0.2
            }

            request = Request(
                "https://api.openai.com/v1/chat/completions",
                data=json.dumps(payload).encode(),
                headers={
                    "Authorization": "Bearer " + api_key,
                    "Content-Type": "application/json"
                }
            )

            with urlopen(request, timeout=35) as response:
                result = json.loads(response.read())

            parsed = json.loads(
                result["choices"][0]["message"]["content"]
            )

            return respond(self, 200, parsed)

        except HTTPError:
            return respond(
                self,
                502,
                {"error": "AI provider returned an error. Check your API key."}
            )

        except (URLError, TimeoutError):
            return respond(
                self,
                502,
                {"error": "Could not reach the AI service. Please try again."}
            )

        except Exception:
            return respond(
                self,
                500,
                {"error": "Something went wrong while analysing this request."}
            )
