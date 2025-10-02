// Monetization & License Management
// Handles all Gumroad licensing, refresh limits, and Pro features

class MonetizationManager {
  constructor() {
    this.PRODUCT_PERMALINK = "instafollow-insights"; // Replace with actual code
    this.GUMROAD_PRODUCT_URL = "https://gumroad.com/l/instafollow-insights";
    this.localStorageKey = "ig_tracker_license";
    this.dailyUsageKey = "ig_tracker_daily_usage";
    this.isInitialized = false;
  }

  async init() {
    if (this.isInitialized) return;

    await this.checkLicenseStatus();
    this.setupEventListeners();
    this.trackDailyUsage();
    this.updateRefreshCounter();
    this.isInitialized = true;
  }

  // License verification with Gumroad
  async verifyLicenseWithGumroad(licenseKey) {
    try {
      const response = await fetch(
        "https://api.gumroad.com/v2/licenses/verify",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            product_permalink: this.PRODUCT_PERMALINK,
            license_key: licenseKey,
            product_id: "KByWw19l7WR_uk_9i7IeJw==",
          }),
        }
      );

      const data = await response.json();

      if (data.success && data.purchase) {
        const purchase = data.purchase;
        const isValid =
          !purchase.refunded &&
          !purchase.chargebacked &&
          !purchase.subscription_cancelled_at &&
          !purchase.subscription_ended_at;

        if (isValid) {
          this.storeLicenseData({
            key: licenseKey,
            email: purchase.email,
            purchaseDate: purchase.created_at,
            verified: true,
            lastVerified: new Date().toISOString(),
          });
        }

        return isValid;
      }

      return false;
    } catch (error) {
      console.error("License verification error:", error);
      return false;
    }
  }

  async checkLicenseStatus() {
    try {
      const storedLicense = this.getStoredLicense();

      if (storedLicense && storedLicense.key) {
        const isValid = await this.verifyLicenseWithGumroad(storedLicense.key);
        this.setLicenseState(isValid, storedLicense.key);
        return isValid;
      }

      this.setLicenseState(false, null);
      return false;
    } catch (error) {
      console.error("Error checking license:", error);
      this.setLicenseState(false, null);
      return false;
    }
  }

  getStoredLicense() {
    try {
      const data = localStorage.getItem(this.localStorageKey);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error("Error reading license data:", error);
      return null;
    }
  }

  storeLicenseData(licenseData) {
    try {
      localStorage.setItem(this.localStorageKey, JSON.stringify(licenseData));
    } catch (error) {
      console.error("Error storing license data:", error);
    }
  }

  setLicenseState(isActive, licenseKey) {
    const state = {
      isActive,
      tier: isActive ? "pro" : "free",
      licenseKey: licenseKey,
    };

    sessionStorage.setItem("license_state", JSON.stringify(state));
    this.updateUIForLicense(isActive);

    window.dispatchEvent(
      new CustomEvent("licenseStatusChanged", {
        detail: state,
      })
    );
  }

  updateUIForLicense(isActive) {
    const elements = {
      freeLabels: document.querySelectorAll("[data-free-label]"),
      proLabels: document.querySelectorAll("[data-pro-label]"),
      upgradeButtons: document.querySelectorAll("[data-upgrade-btn]"),
      subscriptionStatus: document.getElementById("subscriptionStatus"),
      exportButtons: document.querySelectorAll(".export-btn"),
    };

    // Export buttons - Pro only
    elements.exportButtons.forEach((btn) => {
      if (isActive) {
        btn.style.display = "inline-flex";
        btn.removeAttribute("disabled");
      }
    });

    // Labels
    elements.freeLabels.forEach((label) => {
      label.style.display = isActive ? "none" : "block";
    });

    elements.proLabels.forEach((label) => {
      label.style.display = isActive ? "block" : "none";
    });

    // Upgrade buttons
    elements.upgradeButtons.forEach((btn) => {
      btn.style.display = isActive ? "none" : "inline-flex";
    });

    // Subscription status
    if (elements.subscriptionStatus) {
      elements.subscriptionStatus.textContent = isActive
        ? "🔥 Pro Member"
        : "🆓 Free Tier";
      elements.subscriptionStatus.className = isActive
        ? "subscription-status pro"
        : "subscription-status free";
    }

    this.updateRefreshCounter();
  }

  isPro() {
    const state = this.getLicenseState();
    return state.isActive;
  }

  getLicenseState() {
    try {
      const state = sessionStorage.getItem("license_state");
      return state
        ? JSON.parse(state)
        : { isActive: false, tier: "free", licenseKey: null };
    } catch (error) {
      return { isActive: false, tier: "free", licenseKey: null };
    }
  }

  // Daily usage tracking
  trackDailyUsage() {
    const today = new Date().toDateString();
    const usage = this.getTodayUsage();

    if (usage.date !== today) {
      this.resetDailyUsage();
    }
  }

  getTodayUsage() {
    try {
      const usage = localStorage.getItem(this.dailyUsageKey);
      return usage ? JSON.parse(usage) : this.getDefaultUsage();
    } catch (error) {
      return this.getDefaultUsage();
    }
  }

  getDefaultUsage() {
    return {
      date: new Date().toDateString(),
      refreshCount: 0,
      lastRefresh: null,
    };
  }

  resetDailyUsage() {
    const defaultUsage = this.getDefaultUsage();
    localStorage.setItem(this.dailyUsageKey, JSON.stringify(defaultUsage));
  }

  canRefresh() {
    if (this.isPro()) return true;
    const usage = this.getTodayUsage();
    return usage.refreshCount < 1; // Free: 1 per day
  }

  incrementRefreshCount() {
    const usage = this.getTodayUsage();
    usage.refreshCount++;
    usage.lastRefresh = new Date().toISOString();
    localStorage.setItem(this.dailyUsageKey, JSON.stringify(usage));
    this.updateRefreshCounter();
  }

  canExport() {
    return this.isPro(); // Export only for Pro
  }

  getRemainingRefreshes() {
    if (this.isPro()) return "Unlimited";
    const usage = this.getTodayUsage();
    return Math.max(0, 1 - usage.refreshCount);
  }

  updateRefreshCounter() {
    const refreshCountEl = document.getElementById("refreshCount");
    if (refreshCountEl) {
      if (this.isPro()) {
        refreshCountEl.textContent = "∞";
        refreshCountEl.parentElement.title = "Unlimited refreshes (Pro)";
      } else {
        const remaining = this.getRemainingRefreshes();
        refreshCountEl.textContent = remaining;
        refreshCountEl.parentElement.title = `${remaining} refresh${
          remaining !== 1 ? "es" : ""
        } remaining today`;
      }
    }
  }

  openUpgradePage() {
    chrome.tabs.create({ url: this.GUMROAD_PRODUCT_URL });
  }

  setupEventListeners() {
    // Upgrade buttons
    document.addEventListener("click", (e) => {
      if (
        e.target.matches("[data-upgrade-btn]") ||
        e.target.closest("[data-upgrade-btn]")
      ) {
        e.preventDefault();
        this.openUpgradePage();
      }
    });

    // Refresh attempts
    document.addEventListener("click", (e) => {
      if (e.target.matches("#refreshBtn") || e.target.closest("#refreshBtn")) {
        if (!this.canRefresh()) {
          e.preventDefault();
          e.stopPropagation();
          this.showRefreshLimitMessage();
          return false;
        } else {
          setTimeout(() => {
            this.incrementRefreshCount();
          }, 100);
        }
      }
    });

    // Export attempts
    document.addEventListener("click", (e) => {
      if (e.target.matches(".export-btn") || e.target.closest(".export-btn")) {
        if (!this.canExport()) {
          e.preventDefault();
          e.stopPropagation();
          this.showExportLimitMessage();
          return false;
        }
      }
    });
  }

  async activateLicense(licenseKey) {
    if (!licenseKey || licenseKey.trim().length === 0) {
      this.showToast(
        "Invalid License Key",
        "Please enter a valid license key.",
        "error"
      );
      return false;
    }

    const activateBtn = document.getElementById("activateLicenseBtn");
    if (activateBtn) {
      activateBtn.disabled = true;
      activateBtn.textContent = "Verifying...";
    }

    try {
      const isValid = await this.verifyLicenseWithGumroad(licenseKey.trim());

      if (isValid) {
        this.setLicenseState(true, licenseKey.trim());
        this.showToast(
          "License Activated!",
          "Welcome to Instagram Tracker Pro! Unlimited refreshes and export features unlocked.",
          "success"
        );

        const modal = document.getElementById("settingsModal");
        if (modal) {
          modal.classList.add("hidden");
        }

        return true;
      } else {
        this.showToast(
          "Invalid License Key",
          "The license key is invalid, expired, or has been refunded. Please check your key or purchase a new license.",
          "error"
        );
        return false;
      }
    } catch (error) {
      console.error("License activation error:", error);
      this.showToast(
        "Activation Error",
        "Failed to verify license. Please check your internet connection and try again.",
        "error"
      );
      return false;
    } finally {
      if (activateBtn) {
        activateBtn.disabled = false;
        activateBtn.textContent = "Activate License";
      }
    }
  }

  deactivateLicense() {
    localStorage.removeItem(this.localStorageKey);
    sessionStorage.removeItem("license_state");
    this.setLicenseState(false, null);

    this.showToast(
      "License Deactivated",
      "Your Pro license has been deactivated. You now have 1 refresh per day and no export features.",
      "info"
    );
  }

  showRefreshLimitMessage() {
    this.showToast(
      "Daily Limit Reached",
      "Free users get 1 refresh per day. Upgrade to Pro for unlimited refreshes!",
      "warning",
      [
        {
          text: "Upgrade to Pro ($1.49/month)",
          action: () => this.openUpgradePage(),
        },
      ]
    );
  }

  showExportLimitMessage() {
    this.showToast(
      "Export - Pro Feature",
      "Export functionality is available for Pro users. Upgrade to unlock data export!",
      "info",
      [
        {
          text: "Upgrade Now",
          action: () => this.openUpgradePage(),
        },
      ]
    );
  }

  showToast(title, message, type = "info", actions = []) {
    const toast = document.createElement("div");
    toast.className = `toast toast-${type} license-toast`;

    const iconMap = {
      warning: "⚠️",
      info: "ℹ️",
      success: "✅",
      error: "❌",
    };

    toast.innerHTML = `
            <div class="toast-content">
                <div class="toast-icon">${iconMap[type] || "ℹ️"}</div>
                <div class="toast-body">
                    <div class="toast-title">${title}</div>
                    <div class="toast-message">${message}</div>
                    ${
                      actions.length > 0
                        ? `
                        <div class="toast-actions">
                            ${actions
                              .map(
                                (action, index) => `
                                <button class="toast-action-btn" data-action="${index}">
                                    ${action.text}
                                </button>
                            `
                              )
                              .join("")}
                        </div>
                    `
                        : ""
                    }
                </div>
                <button class="toast-close">×</button>
            </div>
        `;

    toast.addEventListener("click", (e) => {
      if (e.target.classList.contains("toast-close")) {
        toast.remove();
      } else if (e.target.classList.contains("toast-action-btn")) {
        const actionIndex = parseInt(e.target.dataset.action);
        if (actions[actionIndex] && actions[actionIndex].action) {
          actions[actionIndex].action();
        }
        toast.remove();
      }
    });

    let container = document.getElementById("toastContainer");
    if (!container) {
      container = document.createElement("div");
      container.id = "toastContainer";
      container.className = "toast-container";
      document.body.appendChild(container);
    }

    container.appendChild(toast);

    setTimeout(() => {
      if (toast.parentElement) {
        toast.remove();
      }
    }, 8000);
  }

  getLicenseInfo() {
    const state = this.getLicenseState();
    const usage = this.getTodayUsage();

    return {
      tier: state.tier,
      isActive: state.isActive,
      licenseKey: state.licenseKey,
      refreshesRemaining: this.getRemainingRefreshes(),
      canExport: this.canExport(),
      usage: usage,
    };
  }
}

// Global instance
window.monetizationManager = new MonetizationManager();

// Export for modules
if (typeof module !== "undefined" && module.exports) {
  module.exports = MonetizationManager;
}
