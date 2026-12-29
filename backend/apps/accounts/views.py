import logging

from django.conf import settings
from django.contrib.auth import (
    authenticate,
    get_user_model,
    login,
    logout,
    password_validation,
)
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.mail import send_mail
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import generics, status
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import AuthenticationFailed, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.models import UserProfile
from apps.accounts.serializers import (
    AuthDetailResponseSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegistrationSerializer,
    UserProfileSerializer,
    UserSerializer,
)
from config.openapi import ApiErrorSerializer, CsrfTokenSerializer

logger = logging.getLogger(__name__)
User = get_user_model()

PASSWORD_RESET_GENERIC_MESSAGE = (
    "If an account is associated with that email address, "
    "a password reset link has been sent."
)
INVALID_RESET_TOKEN_MESSAGE = (
    "This password reset link is invalid or has expired."
)


def _authenticate_by_username_or_email(request, identifier: str, password: str):
    """Authenticate using either username or case-insensitive email."""
    user = authenticate(request, username=identifier, password=password)
    if user is not None:
        return user

    if "@" in identifier:
        matches = list(User.objects.filter(email__iexact=identifier)[:2])
        if len(matches) == 1:
            candidate = matches[0]
            return authenticate(
                request,
                username=candidate.get_username(),
                password=password,
            )
    return None


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfTokenView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(responses=CsrfTokenSerializer)
    def get(self, request):
        return Response({"csrfToken": get_token(request)})


@method_decorator(csrf_protect, name="dispatch")
@extend_schema_view(
    post=extend_schema(
        request=RegistrationSerializer,
        responses={201: UserSerializer, 400: ApiErrorSerializer},
    )
)
class RegistrationView(generics.CreateAPIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_registration"
    serializer_class = RegistrationSerializer


@method_decorator(csrf_protect, name="dispatch")
class LoginView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_login"

    @extend_schema(
        request=LoginSerializer,
        responses={
            200: UserSerializer,
            400: ApiErrorSerializer,
            403: ApiErrorSerializer,
        },
    )
    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = _authenticate_by_username_or_email(
            request,
            serializer.validated_data["username"],
            serializer.validated_data["password"],
        )
        if user is None:
            raise AuthenticationFailed("Invalid username/email or password.")
        login(request, user)
        if serializer.validated_data["remember_me"]:
            request.session.set_expiry(settings.SESSION_COOKIE_AGE)
        else:
            request.session.set_expiry(0)
        return Response(UserSerializer(user).data)


@method_decorator(csrf_protect, name="dispatch")
class PasswordResetRequestView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_password_reset"

    @extend_schema(
        request=PasswordResetRequestSerializer,
        responses={
            200: AuthDetailResponseSerializer,
            400: ApiErrorSerializer,
            429: ApiErrorSerializer,
        },
    )
    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].strip().lower()

        users = list(
            User.objects.filter(email__iexact=email, is_active=True)[:2]
        )
        if len(users) == 1 and users[0].has_usable_password():
            user = users[0]
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_url = (
                f"{settings.FRONTEND_BASE_URL}/reset-password"
                f"?uid={uid}&token={token}"
            )
            timeout_minutes = max(1, settings.PASSWORD_RESET_TIMEOUT // 60)
            subject = "Reset your BriefReady password"
            message = (
                "Hello,\n\n"
                "We received a request to reset your BriefReady password.\n\n"
                f"Reset link (valid for {timeout_minutes} minutes):\n"
                f"{reset_url}\n\n"
                "If you did not request this, you can safely ignore this email. "
                "Your password will remain unchanged.\n\n"
                "— BriefReady"
            )
            try:
                send_mail(
                    subject=subject,
                    message=message,
                    from_email=settings.DEFAULT_FROM_EMAIL,
                    recipient_list=[user.email],
                    fail_silently=False,
                )
            except Exception:
                # Keep response identical to prevent account enumeration.
                logger.exception("Failed to send password reset email.")

        return Response(
            {"detail": PASSWORD_RESET_GENERIC_MESSAGE},
            status=status.HTTP_200_OK,
        )


@method_decorator(csrf_protect, name="dispatch")
class PasswordResetConfirmView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "auth_password_reset_confirm"

    @extend_schema(
        request=PasswordResetConfirmSerializer,
        responses={
            200: AuthDetailResponseSerializer,
            400: ApiErrorSerializer,
            429: ApiErrorSerializer,
        },
    )
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        uid_encoded = serializer.validated_data["uid"]
        token = serializer.validated_data["token"]
        new_password = serializer.validated_data["new_password"]

        user = None
        try:
            user_id = force_str(urlsafe_base64_decode(uid_encoded))
            user = User.objects.filter(pk=user_id, is_active=True).first()
        except (TypeError, ValueError, OverflowError, UnicodeDecodeError):
            user = None

        if user is None or not default_token_generator.check_token(user, token):
            raise ValidationError({"detail": INVALID_RESET_TOKEN_MESSAGE})

        try:
            password_validation.validate_password(new_password, user=user)
        except DjangoValidationError as exc:
            raise ValidationError({"new_password": exc.messages}) from exc

        user.set_password(new_password)
        user.save(update_fields=["password"])

        return Response(
            {
                "detail": (
                    "Your password has been updated. "
                    "You can now sign in with your new password."
                )
            },
            status=status.HTTP_200_OK,
        )


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]
    authentication_classes = [SessionAuthentication]

    @extend_schema(request=None, responses={204: None, 403: ApiErrorSerializer})
    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: UserSerializer, 403: ApiErrorSerializer})
    def get(self, request):
        return Response(UserSerializer(request.user).data)


class UserProfileView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: UserProfileSerializer, 403: ApiErrorSerializer})
    def get(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        return Response(UserProfileSerializer(profile).data)

    @extend_schema(
        request=UserProfileSerializer,
        responses={200: UserProfileSerializer, 400: ApiErrorSerializer},
    )
    def patch(self, request):
        profile, _ = UserProfile.objects.get_or_create(user=request.user)
        serializer = UserProfileSerializer(
            profile,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)
