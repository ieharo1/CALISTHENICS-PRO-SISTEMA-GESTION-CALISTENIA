from django.db import migrations


def forwards(apps, schema_editor):
    from apps.routines.library import load_library

    load_library(apps.get_model("routines", "Exercise"))


class Migration(migrations.Migration):
    dependencies = [("routines", "0002_initial")]
    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
