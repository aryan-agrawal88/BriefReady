from django.urls import path

from apps.analysis.views import GeminiAnalysisView

urlpatterns = [
    path("analyze/", GeminiAnalysisView.as_view(), name="gemini-analysis"),
]
