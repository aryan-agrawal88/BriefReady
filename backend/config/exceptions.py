from rest_framework import status
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None

    response.data = {
        "error": {
            "code": status.HTTP_STATUS_CODES.get(
                response.status_code, "request_error"
            ).lower().replace(" ", "_"),
            "details": response.data,
        }
    }
    return response
