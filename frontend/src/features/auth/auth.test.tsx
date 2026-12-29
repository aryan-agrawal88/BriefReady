import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../shared/api/client";
import { parseAuthError } from "./authErrors";
import {
  evaluatePasswordStrength,
  validateEmail,
  validateIdentifier,
  validateNewPassword,
  validatePasswordConfirmation,
  validateUsername,
} from "./authValidation";
import {
  AccountPage,
  AuthProvider,
  ForgotPasswordPage,
  LoginPage,
  ProtectedRoute,
  RegisterPage,
  ResetPasswordPage,
  RouterProvider,
  sanitizeRedirectPath,
} from "./index";

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  window.history.replaceState(null, "", "/");
  window.localStorage.clear();
  window.sessionStorage.clear();
  document.cookie = "csrftoken=; expires=Thu, 01 Jan 1970 00:00:00 GMT";
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function render(node: React.ReactNode) {
  await act(async () => {
    root.render(node);
  });
}

function setInputValue(input: HTMLInputElement, value: string) {
  const nativeSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value",
  )?.set;
  nativeSetter?.call(input, value);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

async function submitForm(form: HTMLFormElement) {
  await act(async () => {
    form.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await Promise.resolve();
  });
}

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("authValidation", () => {
  it("validates usernames, login identifiers, and emails", () => {
    expect(validateUsername("")).toBeTruthy();
    expect(validateUsername("khyati")).toBeUndefined();
    expect(validateIdentifier("")).toBeTruthy();
    expect(validateIdentifier("khyati")).toBeUndefined();
    expect(validateIdentifier("khyati@kortexa.dev")).toBeUndefined();
    expect(validateEmail("")).toBeTruthy();
    expect(validateEmail("not-an-email")).toBeTruthy();
    expect(validateEmail("khyati@kortexa.dev")).toBeUndefined();
  });

  it("enforces Django's 12-character password rule and validators", () => {
    expect(validateNewPassword("Short1!")).toMatch(/12 characters/i);
    expect(validateNewPassword("123456789012")).toMatch(/numeric/i);
    expect(validateNewPassword("password1234")).toMatch(/common/i);
    expect(validateNewPassword("khyati-secret-1", "khyati")).toMatch(
      /similar/i,
    );
    expect(
      validateNewPassword("Long-safe-password-489!", "khyati"),
    ).toBeUndefined();
    expect(
      validatePasswordConfirmation(
        "Long-safe-password-489!",
        "Different-password-489!",
      ),
    ).toMatch(/do not match/i);
  });

  it("scores password strength progressively", () => {
    expect(evaluatePasswordStrength("").score).toBe(0);
    expect(evaluatePasswordStrength("123456789012").label).toBe("Weak");
    expect(
      evaluatePasswordStrength("CorrectHorse!2026").score,
    ).toBeGreaterThanOrEqual(3);
  });
});

describe("authErrors", () => {
  it("parses Django error envelopes into field and form errors", () => {
    const fieldErr = new ApiError("bad", 400, {
      error: {
        code: "invalid",
        details: {
          email: ["An account with this email already exists."],
          new_password: ["This password is too common."],
        },
      },
    });
    expect(parseAuthError(fieldErr)).toEqual({
      status: 400,
      fieldErrors: {
        email: "An account with this email already exists.",
        new_password: "This password is too common.",
      },
    });

    const authErr = new ApiError("denied", 403, {
      error: {
        code: "authentication_failed",
        details: { detail: "Invalid username/email or password." },
      },
    });
    expect(parseAuthError(authErr).formError).toBe(
      "Invalid username/email or password.",
    );

    expect(parseAuthError(new ApiError("rate", 429, null)).formError).toMatch(
      /too many attempts/i,
    );

    expect(parseAuthError(new TypeError("Failed to fetch")).formError).toMatch(
      /unable to reach/i,
    );
  });
});

describe("sanitizeRedirectPath", () => {
  it("blocks external and protocol-relative redirects", () => {
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/workspace");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/workspace");
    expect(sanitizeRedirectPath(null)).toBe("/workspace");
    expect(sanitizeRedirectPath("/account")).toBe("/account");
  });
});

describe("LoginPage", () => {
  it("renders expected copy, username-or-email field, remember-me control, and password toggle", async () => {
    await render(
      <RouterProvider>
        <AuthProvider skipInitialFetch>
          <LoginPage />
        </AuthProvider>
      </RouterProvider>,
    );

    expect(container.textContent).toContain("Welcome back.");
    expect(container.textContent).toContain(
      "Pick up where your project left off.",
    );
    expect(container.textContent).toContain("Username or email");
    expect(container.querySelector("#login-remember-me")).not.toBeNull();

    const passwordInput = container.querySelector(
      "#login-password",
    ) as HTMLInputElement;
    const toggleBtn = container.querySelector(
      ".auth-password-toggle",
    ) as HTMLButtonElement;
    expect(passwordInput.type).toBe("password");

    await act(async () => {
      toggleBtn.click();
    });
    expect(passwordInput.type).toBe("text");
    expect(toggleBtn.getAttribute("aria-pressed")).toBe("true");
  });

  it("validates empty submission and logs in with email and remember_me via CSRF + /auth/login/", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith("/auth/csrf/")) {
        document.cookie = "csrftoken=csrf-123";
        return Promise.resolve(jsonResponse({ csrfToken: "csrf-123" }));
      }
      if (url.endsWith("/auth/login/")) {
        return Promise.resolve(
          jsonResponse({
            id: 1,
            username: "khyati",
            email: "khyati@example.test",
            profile: null,
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });
    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState(null, "", "/login?next=%2Faccount");

    await render(
      <RouterProvider>
        <AuthProvider skipInitialFetch>
          <LoginPage />
        </AuthProvider>
      </RouterProvider>,
    );

    const form = container.querySelector("form") as HTMLFormElement;
    await submitForm(form);
    expect(container.textContent).toContain(
      "Enter your username or email address.",
    );
    expect(container.textContent).toContain("Enter your password.");
    expect(fetchMock).not.toHaveBeenCalled();

    const rememberCheckbox = container.querySelector(
      "#login-remember-me",
    ) as HTMLInputElement;
    await act(async () => {
      setInputValue(
        container.querySelector("#login-username") as HTMLInputElement,
        "khyati@example.test",
      );
      setInputValue(
        container.querySelector("#login-password") as HTMLInputElement,
        "Long-safe-password-489!",
      );
      rememberCheckbox.click();
    });
    await submitForm(form);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/auth/login/");
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body))).toEqual({
      username: "khyati@example.test",
      password: "Long-safe-password-489!",
      remember_me: true,
    });
    expect(window.location.pathname).toBe("/account");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("surfaces API authentication errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string) => {
        if (url.endsWith("/auth/csrf/")) {
          return Promise.resolve(jsonResponse({ csrfToken: "csrf-123" }));
        }
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "authentication_failed",
                details: { detail: "Invalid username/email or password." },
              },
            },
            403,
          ),
        );
      }),
    );

    await render(
      <RouterProvider>
        <AuthProvider skipInitialFetch>
          <LoginPage />
        </AuthProvider>
      </RouterProvider>,
    );

    await act(async () => {
      setInputValue(
        container.querySelector("#login-username") as HTMLInputElement,
        "khyati",
      );
      setInputValue(
        container.querySelector("#login-password") as HTMLInputElement,
        "WrongPassword123!",
      );
    });
    await submitForm(container.querySelector("form") as HTMLFormElement);

    expect(container.textContent).toContain(
      "Invalid username/email or password.",
    );
  });
});

describe("RegisterPage", () => {
  it("validates fields and handles account creation", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith("/auth/csrf/")) {
        return Promise.resolve(jsonResponse({ csrfToken: "csrf-abc" }));
      }
      if (url.endsWith("/auth/register/")) {
        return Promise.resolve(
          jsonResponse(
            {
              id: 2,
              username: "new-user",
              email: "new@example.test",
              profile: null,
            },
            201,
          ),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });
    vi.stubGlobal("fetch", fetchMock);

    await render(
      <RouterProvider>
        <AuthProvider skipInitialFetch>
          <RegisterPage />
        </AuthProvider>
      </RouterProvider>,
    );

    expect(container.textContent).toContain("Start with clarity.");

    await act(async () => {
      setInputValue(
        container.querySelector("#register-username") as HTMLInputElement,
        "new-user",
      );
      setInputValue(
        container.querySelector("#register-email") as HTMLInputElement,
        "bad-email",
      );
      setInputValue(
        container.querySelector("#register-password") as HTMLInputElement,
        "short",
      );
      setInputValue(
        container.querySelector("#register-confirm-password") as HTMLInputElement,
        "different",
      );
    });

    await submitForm(container.querySelector("form") as HTMLFormElement);
    expect(container.textContent).toContain("Enter a valid email address");
    expect(container.textContent).toContain("at least 12 characters");
    expect(container.textContent).toContain("Passwords do not match.");
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      setInputValue(
        container.querySelector("#register-email") as HTMLInputElement,
        "new@example.test",
      );
      setInputValue(
        container.querySelector("#register-password") as HTMLInputElement,
        "Long-safe-password-489!",
      );
      setInputValue(
        container.querySelector("#register-confirm-password") as HTMLInputElement,
        "Long-safe-password-489!",
      );
    });
    await submitForm(container.querySelector("form") as HTMLFormElement);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain("Account ready for new-user");
    expect(container.textContent).toContain("Continue to sign in");
  });

  it("shows server-side duplicate email error", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((url: string) => {
        if (url.endsWith("/auth/csrf/")) {
          return Promise.resolve(jsonResponse({ csrfToken: "csrf-abc" }));
        }
        return Promise.resolve(
          jsonResponse(
            {
              error: {
                code: "invalid",
                details: {
                  email: ["An account with this email already exists."],
                },
              },
            },
            400,
          ),
        );
      }),
    );

    await render(
      <RouterProvider>
        <AuthProvider skipInitialFetch>
          <RegisterPage />
        </AuthProvider>
      </RouterProvider>,
    );

    await act(async () => {
      setInputValue(
        container.querySelector("#register-username") as HTMLInputElement,
        "another",
      );
      setInputValue(
        container.querySelector("#register-email") as HTMLInputElement,
        "taken@example.test",
      );
      setInputValue(
        container.querySelector("#register-password") as HTMLInputElement,
        "Long-safe-password-489!",
      );
      setInputValue(
        container.querySelector("#register-confirm-password") as HTMLInputElement,
        "Long-safe-password-489!",
      );
    });
    await submitForm(container.querySelector("form") as HTMLFormElement);

    expect(container.textContent).toContain(
      "An account with this email already exists.",
    );
  });
});

describe("ForgotPasswordPage & ResetPasswordPage", () => {
  it("submits email to /api/auth/password-reset/ and shows generic confirmation", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith("/auth/csrf/")) {
        return Promise.resolve(jsonResponse({ csrfToken: "csrf-reset" }));
      }
      if (url.endsWith("/auth/password-reset/")) {
        return Promise.resolve(
          jsonResponse({
            detail:
              "If an account is associated with that email address, a password reset link has been sent.",
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });
    vi.stubGlobal("fetch", fetchMock);

    await render(
      <RouterProvider>
        <AuthProvider skipInitialFetch>
          <ForgotPasswordPage />
        </AuthProvider>
      </RouterProvider>,
    );

    expect(container.textContent).toContain("Forgot your password?");
    await submitForm(container.querySelector("form") as HTMLFormElement);
    expect(container.textContent).toContain("Enter your email address.");
    expect(fetchMock).not.toHaveBeenCalled();

    await act(async () => {
      setInputValue(
        container.querySelector("#forgot-email") as HTMLInputElement,
        "user@example.test",
      );
    });
    await submitForm(container.querySelector("form") as HTMLFormElement);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/auth/password-reset/");
    expect(container.textContent).toContain("Check your inbox.");
  });

  it("shows missing token notice when ResetPasswordPage lacks uid/token", async () => {
    window.history.replaceState(null, "", "/reset-password");
    await render(
      <RouterProvider>
        <AuthProvider skipInitialFetch>
          <ResetPasswordPage />
        </AuthProvider>
      </RouterProvider>,
    );

    expect(container.textContent).toContain("missing a valid reset token");
    expect(container.textContent).toContain("Request a new reset link");
  });

  it("confirms password reset with valid uid/token and surfaces invalid token errors", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith("/auth/csrf/")) {
        return Promise.resolve(jsonResponse({ csrfToken: "csrf-confirm" }));
      }
      if (url.endsWith("/auth/password-reset/confirm/")) {
        return Promise.resolve(
          jsonResponse({
            detail:
              "Your password has been updated. You can now sign in with your new password.",
          }),
        );
      }
      return Promise.resolve(jsonResponse({}, 404));
    });
    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState(null, "", "/reset-password?uid=MQ&token=abc-123");

    await render(
      <RouterProvider>
        <AuthProvider skipInitialFetch>
          <ResetPasswordPage />
        </AuthProvider>
      </RouterProvider>,
    );

    await act(async () => {
      setInputValue(
        container.querySelector("#reset-password") as HTMLInputElement,
        "Long-safe-password-489!",
      );
      setInputValue(
        container.querySelector("#reset-confirm-password") as HTMLInputElement,
        "Long-safe-password-489!",
      );
    });
    await submitForm(container.querySelector("form") as HTMLFormElement);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][0]).toBe("/api/auth/password-reset/confirm/");
    expect(JSON.parse(String(fetchMock.mock.calls[1][1].body))).toEqual({
      uid: "MQ",
      token: "abc-123",
      new_password: "Long-safe-password-489!",
    });
    expect(container.textContent).toContain("Password updated.");
  });
});

describe("AuthProvider & ProtectedRoute", () => {
  it("redirects unauthenticated users when /auth/me/ returns 403", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(jsonResponse({ detail: "Not authenticated" }, 403)),
    );
    window.history.replaceState(null, "", "/account");

    await render(
      <RouterProvider>
        <AuthProvider>
          <ProtectedRoute>
            <AccountPage />
          </ProtectedRoute>
        </AuthProvider>
      </RouterProvider>,
    );

    expect(window.location.pathname).toBe("/login");
    expect(window.location.search).toBe("?next=%2Faccount");
  });

  it("restores authenticated session and logs out cleanly via CSRF + /auth/logout/", async () => {
    const fetchMock = vi.fn().mockImplementation((url: string) => {
      if (url.endsWith("/auth/me/")) {
        return Promise.resolve(
          jsonResponse({
            id: 7,
            username: "aryan",
            email: "aryan@example.test",
            profile: null,
          }),
        );
      }
      if (url.endsWith("/auth/csrf/")) {
        document.cookie = "csrftoken=logout-csrf";
        return Promise.resolve(jsonResponse({ csrfToken: "logout-csrf" }));
      }
      if (url.endsWith("/auth/logout/")) {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(jsonResponse({}, 404));
    });
    vi.stubGlobal("fetch", fetchMock);
    window.history.replaceState(null, "", "/account");

    await render(
      <RouterProvider>
        <AuthProvider>
          <ProtectedRoute>
            <AccountPage />
          </ProtectedRoute>
        </AuthProvider>
      </RouterProvider>,
    );

    expect(container.textContent).toContain("Signed in as aryan");
    expect(container.textContent).toContain("aryan@example.test");

    const logoutBtn = Array.from(container.querySelectorAll("button")).find(
      (btn) => btn.textContent?.includes("Sign out"),
    ) as HTMLButtonElement;
    await act(async () => {
      logoutBtn.click();
      await Promise.resolve();
    });

    expect(
      fetchMock.mock.calls.some(([url]) =>
        String(url).endsWith("/auth/logout/"),
      ),
    ).toBe(true);
  });
});
