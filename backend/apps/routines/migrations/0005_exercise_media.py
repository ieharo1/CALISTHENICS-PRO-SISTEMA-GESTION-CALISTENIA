from django.db import migrations, models


def forwards(apps, schema_editor):
    from apps.routines.library import load_library

    load_library(apps.get_model("routines", "Exercise"))


class Migration(migrations.Migration):
    dependencies = [("routines", "0004_exercise_patterns")]

    operations = [
        migrations.AddField(
            model_name="exercise",
            name="media",
            field=models.JSONField(
                blank=True,
                default=list,
                help_text="Archivos de la carpeta /ejercicios/ del frontend; dos archivos se muestran como animación",
                verbose_name="ilustraciones",
            ),
        ),
        migrations.RunPython(forwards, migrations.RunPython.noop),
    ]
