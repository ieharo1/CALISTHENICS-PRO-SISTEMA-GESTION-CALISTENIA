"""Búsqueda global (Ctrl+K): socios, prospectos, productos, clases, rutinas, ejercicios y facturas."""

from django.db.models import Q
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.access import has_perm
from apps.core.permissions import IsGymMember
from apps.core.tenancy import GymScopedMixin

from .models import GymMember

LIMIT = 5


class SearchView(GymScopedMixin, APIView):
    permission_classes = [IsGymMember]

    def get(self, request):
        q = (request.query_params.get("q") or "").strip()
        if len(q) < 2:
            return Response({"q": q, "groups": []})
        me, gym = self.membership, self.gym
        staff = me.role != "member"
        groups = []

        def add(key, label, items):
            if items:
                groups.append({"key": key, "label": label, "items": items})

        words = q.split()
        if has_perm(me, "members.view"):
            qs = GymMember.objects.filter(gym=gym, is_active=True).select_related("user")
            for w in words:
                qs = qs.filter(Q(user__first_name__icontains=w) | Q(user__last_name__icontains=w) | Q(code__iexact=w)
                               | Q(id_number__startswith=w) | Q(user__phone__icontains=w) | Q(user__email__icontains=w))
            add("members", "Personas", [
                {"title": m.user.get_full_name(), "subtitle": f"{m.get_role_display()} · {m.code}" if m.code else m.get_role_display(),
                 "to": f"/socios/{m.id}" if m.role == "member" else "/equipo", "icon": "user", "initials": m.user.initials}
                for m in qs.order_by("user__first_name")[:LIMIT]])
        if has_perm(me, "leads.manage"):
            from apps.crm.models import Lead

            qs = Lead.objects.filter(gym=gym)
            for w in words:
                qs = qs.filter(Q(first_name__icontains=w) | Q(last_name__icontains=w) | Q(phone__icontains=w))
            add("leads", "Prospectos", [
                {"title": lead.full_name, "subtitle": lead.get_status_display(), "to": f"/prospectos?abrir={lead.id}", "icon": "magnet"}
                for lead in qs[:LIMIT]])
        if staff or gym.store_enabled:
            from apps.store.models import Product

            qs = Product.objects.filter(gym=gym, is_active=True).filter(Q(name__icontains=q) | Q(sku__iexact=q))
            store_to = "/tienda" if has_perm(me, "store.sell") or has_perm(me, "store.manage") else "/catalogo"
            add("products", "Tienda", [
                {"title": p.name, "subtitle": f"${p.price_with_tax:.2f}", "to": store_to, "icon": "shopping-bag"} for p in qs[:LIMIT]])
        from apps.classes.models import GymClass

        qs = GymClass.objects.filter(gym=gym, is_active=True, name__icontains=q).select_related("branch")
        add("classes", "Clases", [
            {"title": c.name, "subtitle": f"{c.get_weekday_display()} {c.start_time:%H:%M}" + (f" · {c.branch.name}" if c.branch else ""),
             "to": "/clases" if staff else "/mis-clases", "icon": "calendar"} for c in qs[:LIMIT]])
        from apps.routines.models import Exercise, Routine

        if staff:
            qs = Routine.objects.filter(gym=gym, name__icontains=q, is_template=True)
            add("routines", "Rutinas", [{"title": r.name, "subtitle": "Rutina", "to": f"/rutinas/{r.id}", "icon": "list-checks"} for r in qs[:LIMIT]])
        qs = Exercise.objects.filter(Q(gym__isnull=True) | Q(gym=gym), name__icontains=q)
        add("exercises", "Ejercicios", [
            {"title": e.name, "subtitle": e.get_muscle_group_display(), "to": f"/ejercicios?q={e.name}", "icon": "dumbbell"} for e in qs[:LIMIT]])
        if has_perm(me, "invoices.manage"):
            from apps.invoicing.models import Invoice

            qs = Invoice.objects.filter(gym=gym).filter(Q(number__icontains=q) | Q(customer_name__icontains=q))
            add("invoices", "Facturas", [
                {"title": i.number, "subtitle": f"{i.customer_name} · ${i.total}", "to": f"/facturas/{i.id}", "icon": "file-text"} for i in qs[:LIMIT]])
        return Response({"q": q, "groups": groups})
