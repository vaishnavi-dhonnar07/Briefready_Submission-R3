
import json
import os
import re

from http.server import BaseHTTPRequestHandler
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError


def send(handler, code, obj):
    body = json.dumps(obj).encode()

    handler.send_response(code)
    handler.send_header("Content-Type", "application/json")
    handler.send_header("Access-Control-Allow-Origin", "*")
    handler.send_header("Access-Control-Allow-Headers", "Content-Type")
    handler.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
    handler.end_headers()
    handler.wfile.write(body)


def simple_compare(message, agreement):
    low = message.lower()

    excluded = [
        x.strip()
        for x in agreement.get("excluded", [])
        if x.strip()
    ]

    boundaries = [
        x.strip()
        for x in agreement.get("boundaries", [])
        if x.strip()
    ]

    terms = [
        x
        for x in excluded + boundaries
        if any(
            word in low
            for word in re.findall(r"[a-zA-Z]{4,}", x.lower())
        )
    ]

    additions = []

    for phrase in [
        "loyalty",
        "rewards",
        "mobile app",
        "subscription",
        "international shipping",
        "extra page",
        "extra product",
        "multilingual"
    ]:
        if phrase in low:
            additions.append(phrase)

    if terms or additions:
        return {
            "status": "review",
            "headline": "Possible scope change — review before agreeing",
            "findings": list(dict.fromkeys(terms + additions)),
            "explanation": (
                "The message appears to overlap with an item marked "
                "as excluded or a project boundary. Confirm the impact, "
                "cost and timeline with the client before accepting it."
            )
        }

    return {
        "status": "check",
        "headline": "No clear scope change detected",
        "findings": [
            "No direct match to the listed exclusions was found."
        ],
        "explanation": (
            "This is not proof that the request is in scope. "
            "Compare deliverables, effort, cost and timeline "
            "with the confirmed brief."
        )
    }


class handler(BaseHTTPRequestHandler):

    def do_OPTIONS(self):
        send(self, 200, {})

    def do_POST(self):
        try:
            data = json.loads(
                self.rfile.read(
                    int(self.headers.get("Content-Length", 0))
                ) or b"{}"
            )

            message = str(data.get("message", ""))[:6000]
            agreement = data.get("agreement") or {}

            if len(message.strip()) < 5:
                return send(
                    self,
                    400,
                    {"error": "Enter the new client message first."}
                )

            api_key = os.environ.get("OPENAI_API_KEY")

            if not api_key:
                return send(
                    self,
                    200,
                    simple_compare(message, agreement)
                )

            system = """
Compare a new client message with a confirmed project agreement.

Return only JSON with:
status, headline, findings, explanation.

status must be review or check.

Be cautious. Do not claim legal certainty.
Identify additions, changed quantities, excluded features,
timeline changes and budget changes.

Never invent agreement terms.
"""

            payload = {
                "model": os.environ.get(
                    "OPENAI_MODEL",
                    "gpt-4o-mini"
                ),
                "messages": [
                    {
                        "role": "system",
                        "content": system
                    },
                    {
                        "role": "user",
                        "content": json.dumps({
                            "new_message": message,
                            "agreement": agreement
                        })
                    }
                ],
                "response_format": {
                    "type": "json_object"
                },
                "temperature": 0.1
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

            output = json.loads(
                result["choices"][0]["message"]["content"]
            )

            return send(self, 200, output)

        except HTTPError:
            return send(
                self,
                502,
                {"error": "AI provider returned an error. Check your API key."}
            )

        except (URLError, TimeoutError):
            return send(
                self,
                502,
                {"error": "Could not reach the AI service."}
            )

        except Exception:
            return send(
                self,
                500,
                {"error": "Could not compare scope right now."}
            )
