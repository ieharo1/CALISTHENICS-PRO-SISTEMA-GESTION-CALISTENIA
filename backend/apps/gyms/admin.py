from django.contrib import admin

from .models import Gym, GymMember, Invitation


@admin.register(Gym)
class GymAdmin(admin.ModelAdmin):
    list_display = ["name", "city", "country", "join_code", "is_active", "created_at"]
    list_filter = ["is_active", "country"]
    search_fields = ["name", "slug", "email", "tax_id"]
    prepopulated_fields = {"slug": ("name",)}


@admin.register(GymMember)
class GymMemberAdmin(admin.ModelAdmin):
    list_display = ["user", "gym", "role", "code", "is_active", "joined_on"]
    list_filter = ["role", "is_active", "gym"]
    search_fields = ["user__email", "user__first_name", "user__last_name", "code"]
    raw_id_fields = ["user", "trainer"]


@admin.register(Invitation)
class InvitationAdmin(admin.ModelAdmin):
    list_display = ["member", "created_at", "expires_at", "accepted_at"]
    raw_id_fields = ["member", "created_by"]
