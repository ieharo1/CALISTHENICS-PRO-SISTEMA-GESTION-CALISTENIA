from django.db import migrations


def forwards(apps, schema_editor):
    Gym = apps.get_model("gyms", "Gym")
    Branch = apps.get_model("gyms", "Branch")
    GymMember = apps.get_model("gyms", "GymMember")
    for gym in Gym.objects.all():
        if Branch.objects.filter(gym=gym).exists():
            continue
        branch = Branch.objects.create(
            gym=gym, name="Sede principal", address=gym.address, city=gym.city, phone=gym.phone,
            opening_hours=gym.opening_hours, color=gym.brand_color, is_main=True,
        )
        GymMember.objects.filter(gym=gym, role="member", home_branch__isnull=True).update(home_branch=branch)


class Migration(migrations.Migration):
    dependencies = [("gyms", "0003_gym_role_permissions_gymmember_height_cm_and_more")]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
