"""Formato de errores uniforme para toda la API."""

import logging

from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)

MESSAGES = {
    400: "Revisa los datos enviados.",
    401: "Tu sesión no es válida. Inicia sesión de nuevo.",
    403: "No tienes permiso para esta acción.",
    404: "No encontramos lo que buscas.",
    405: "Método no permitido.",
    409: "Hay un conflicto con el estado actual.",
    429: "Demasiadas solicitudes. Intenta en un momento.",
}


def _first_message(data):
    if isinstance(data, dict):
        if "detail" in data:
            return str(data["detail"])
        for value in data.values():
            msg = _first_message(value)
            if msg:
                return msg
    if isinstance(data, list) and data:
        return _first_message(data[0])
    if isinstance(data, str):
        return data
    return None


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        logger.exception("Error no controlado", exc_info=exc)
        return Response(
            {"error": True, "status_code": 500, "message": "Error interno del servidor.", "details": {}},
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )
    details = response.data
    message = _first_message(details) or MESSAGES.get(response.status_code, "Ha ocurrido un error.")
    if response.status_code == 400 and isinstance(details, dict) and "detail" not in details:
        message = _first_message(details) or MESSAGES[400]
    response.data = {
        "error": True,
        "status_code": response.status_code,
        "message": message,
        "details": details,
    }
    return response
