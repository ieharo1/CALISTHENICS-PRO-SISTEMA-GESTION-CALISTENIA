"""Vistas de la app de rutinas y ejercicios."""

from rest_framework import viewsets, permissions, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django_filters.rest_framework import DjangoFilterBackend

from .models import Exercise, Routine, RoutineExercise
from .serializers import (
    ExerciseSerializer,
    RoutineSerializer,
    RoutineCreateSerializer,
    RoutineExerciseSerializer,
)
from apps.users.permissions import IsOwnerOrReadOnly


class ExerciseViewSet(viewsets.ModelViewSet):
    """
    ViewSet para CRUD de ejercicios.

    list: Obtener todos los ejercicios
    create: Crear un nuevo ejercicio (solo admin)
    retrieve: Obtener detalles de un ejercicio
    update: Actualizar un ejercicio (solo admin)
    destroy: Eliminar un ejercicio (solo admin)
    """

    queryset = Exercise.objects.all()
    serializer_class = ExerciseSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_fields = ["difficulty", "muscle_group"]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "difficulty", "muscle_group", "created_at"]

    def get_permissions(self):
        """Solo administradores pueden crear, actualizar o eliminar ejercicios."""
        if self.action in ["create", "update", "partial_update", "destroy"]:
            return [permissions.IsAdminUser()]
        return [permissions.IsAuthenticated()]


class RoutineViewSet(viewsets.ModelViewSet):
    """
    ViewSet para CRUD de rutinas.

    list: Obtener rutinas del usuario actual
    create: Crear una nueva rutina
    retrieve: Obtener detalles de una rutina
    update: Actualizar una rutina (solo dueño)
    destroy: Eliminar una rutina (solo dueño)
    """

    permission_classes = [permissions.IsAuthenticated, IsOwnerOrReadOnly]
    filter_backends = [
        DjangoFilterBackend,
        filters.SearchFilter,
        filters.OrderingFilter,
    ]
    filterset_fields = ["is_public"]
    search_fields = ["name", "description"]
    ordering_fields = ["name", "created_at"]

    def get_queryset(self):
        """Retornar rutinas del usuario actual o rutinas públicas."""
        user = self.request.user
        return Routine.objects.filter(user=user).prefetch_related(
            "routine_exercises__exercise"
        )

    def get_serializer_class(self):
        """Usar serializer diferente para creación/actualización."""
        if self.action in ["create", "update", "partial_update"]:
            return RoutineCreateSerializer
        return RoutineSerializer

    @action(detail=True, methods=["get", "post"])
    def exercises(self, request, pk=None):
        """
        GET: Listar ejercicios de una rutina.
        POST: Agregar ejercicio a la rutina.
        """
        routine = self.get_object()

        if request.method == "GET":
            exercises = routine.routine_exercises.all()
            serializer = RoutineExerciseSerializer(exercises, many=True)
            return Response(serializer.data)

        elif request.method == "POST":
            serializer = RoutineExerciseSerializer(data=request.data)
            if serializer.is_valid():
                serializer.save(routine=routine)
                return Response(serializer.data, status=status.HTTP_201_CREATED)
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(
        detail=True, methods=["delete"], url_path="exercises/(?P<exercise_id>[0-9]+)"
    )
    def remove_exercise(self, request, pk=None, exercise_id=None):
        """Eliminar ejercicio de una rutina."""
        routine = self.get_object()
        try:
            routine_exercise = routine.routine_exercises.get(id=exercise_id)
            routine_exercise.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        except RoutineExercise.DoesNotExist:
            return Response(
                {"error": "Ejercicio no encontrado en la rutina."},
                status=status.HTTP_404_NOT_FOUND,
            )

    @action(detail=False, methods=["get"])
    def public(self, request):
        """Obtener rutinas públicas de otros usuarios."""
        public_routines = (
            Routine.objects.filter(is_public=True)
            .exclude(user=request.user)
            .prefetch_related("routine_exercises__exercise")
        )

        page = self.paginate_queryset(public_routines)
        if page is not None:
            serializer = RoutineSerializer(page, many=True)
            return self.get_paginated_response(serializer.data)

        serializer = RoutineSerializer(public_routines, many=True)
        return Response(serializer.data)
