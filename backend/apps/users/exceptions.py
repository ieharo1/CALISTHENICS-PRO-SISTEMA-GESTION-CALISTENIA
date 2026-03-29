"""Manejador de excepciones personalizado."""

from rest_framework.views import exception_handler
from rest_framework.response import Response
from rest_framework import status


def custom_exception_handler(exc, context):
    """Manejo personalizado de excepciones para respuestas consistentes."""

    response = exception_handler(exc, context)

    if response is not None:
        custom_response = {
            "error": True,
            "status_code": response.status_code,
            "message": _get_error_message(response.status_code),
            "details": response.data,
        }
        response.data = custom_response
    else:
        # Manejo de excepciones no controladas
        response = Response(
            {
                "error": True,
                "status_code": 500,
                "message": "Error interno del servidor.",
                "details": str(exc),
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

    return response


def _get_error_message(status_code):
    """Obtener mensaje de error basado en el código de estado."""
    messages = {
        400: "Solicitud incorrecta.",
        401: "No autorizado. Inicie sesión para continuar.",
        403: "No tiene permisos para realizar esta acción.",
        404: "Recurso no encontrado.",
        405: "Método no permitido.",
        500: "Error interno del servidor.",
    }
    return messages.get(status_code, "Ha ocurrido un error.")
