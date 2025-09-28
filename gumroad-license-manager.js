// Updated Gumroad License Manager with new monetization strategy
// Free: Charts available, unlimited users, 1 refresh per day
// Pro: Unlimited refreshes + export functionality

class GumroadLicenseManager {
  constructor() {
    // Replace with your actual Gumroad product permalink
    this.PRODUCT_PERMALINK = "YOUR_GUMROAD_PRODUCT_CODE"; // e.g., 'abcd1234'
    this.GUMROAD_PRODUCT_URL = "https://gumroad.com/l/YOUR_PRODUCT_CODE"; // Your product page
    this.localStorageKey = "ig_tracker_license";
    this.dailyUsageKey = "ig_tracker_daily_usage";
    this.init();
  }

  init() {
    this.checkLicenseStatus();
    this.setupEventListeners();
    this.trackDailyUsage();
    this.updateRefreshCounter();
  }

  // Check license status on app start
  async checkLicenseStatus() {
    try {
      const storedLicense = this.getStoredLicense();

      if (storedLicense && storedLicense.key) {
        const isValid = await this.verifyLicenseWithGumroad(storedLicense.key);
        this.setLicenseState(isValid, storedLicense.key);
        return isValid;
      }

      // No license stored, default to free
      this.setLicenseState(false, null);
      return false;
    } catch (error) {
      console.error("Error checking license:", error);
      this.setLicenseState(false, null);
      return false;
    }
  }

  // Verify license with Gumroad API
  async verifyLicenseWithGumroad(licenseKey) {
    try {
      const response = await fetch(
        "https://api.gumroad.com/v2/licenses/verify",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            product_permalink: this.PRODUCT_PERMALINK,
            license_key: licenseKey,
          }),
        }
      );

      const data = await response.json();

      if (data.success && data.purchase) {
        const purchase = data.purchase;

        // Check if purchase is valid and not refunded/cancelled
        const isValid =
          !purchase.refunded &&
          !purchase.chargebacked &&
          !purchase.subscription_cancelled_at &&
          !purchase.subscription_ended_at;

        if (isValid) {
          // Store additional purchase info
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
      console.error("Error verifying license with Gumroad:", error);
      return false;
    }
  }

  // Get stored license data
  getStoredLicense() {
    try {
      const data = localStorage.getItem(this.localStorageKey);
      return data ? JSON.parse(data) : null;
    } catch (error) {
      console.error("Error reading license data:", error);
      return null;
    }
  }

  // Store license data locally
  storeLicenseData(licenseData) {
    try {
      localStorage.setItem(this.localStorageKey, JSON.stringify(licenseData));
    } catch (error) {
      console.error("Error storing license data:", error);
    }
  }

  // Set license state and update UI
  setLicenseState(isActive, licenseKey) {
    const state = {
      isActive,
      tier: isActive ? "pro" : "free",
      licenseKey: licenseKey,
    };

    // Store in session for quick access
    sessionStorage.setItem("license_state", JSON.stringify(state));

    // Update UI elements
    this.updateUIForLicense(isActive);

    // Dispatch event for other components
    window.dispatchEvent(
      new CustomEvent("licenseStatusChanged", {
        detail: state,
      })
    );

    console.log("License state updated:", state);
  }

  // Update UI based on license status
  updateUIForLicense(isActive) {
    const elements = {
      proFeatures: document.querySelectorAll("[data-pro-feature]"),
      freeLabels: document.querySelectorAll("[data-free-label]"),
      proLabels: document.querySelectorAll("[data-pro-label]"),
      upgradeButtons: document.querySelectorAll("[data-upgrade-btn]"),
      subscriptionStatus: document.getElementById("subscriptionStatus"),
      chartsSection: document.querySelector(".charts-section"),
      proOverlays: document.querySelectorAll(".pro-feature-overlay"),
      exportButtons: document.querySelectorAll(".export-btn"),
      limitationNotices: document.querySelectorAll(".free-limitation-notice"),
    };

    // Export buttons - only show for Pro users
    // elements.exportButtons.forEach((btn) => {
    //   if (isActive) {
    //     btn.style.display = "inline-flex";
    //     btn.removeAttribute("disabled");
    //   } else {
    //     btn.style.display = "none";
    //   }
    // });

    // Show appropriate labels
    elements.freeLabels.forEach((label) => {
      label.style.display = isActive ? "none" : "block";
    });

    elements.proLabels.forEach((label) => {
      label.style.display = isActive ? "block" : "none";
    });

    // Show/hide upgrade buttons
    elements.upgradeButtons.forEach((btn) => {
      btn.style.display = isActive ? "none" : "inline-flex";
    });

    // Update subscription status display
    if (elements.subscriptionStatus) {
      elements.subscriptionStatus.textContent = isActive
        ? "🔥 Pro Member"
        : "🆓 Free Tier";
      elements.subscriptionStatus.className = isActive
        ? "subscription-status pro"
        : "subscription-status free";
    }

    // Charts are now available for everyone - remove overlays
    elements.proOverlays.forEach((overlay) => {
      overlay.style.display = "none";
    });

    // Hide limitation notices (no more 50 user limit)
    elements.limitationNotices.forEach((notice) => {
      notice.style.display = "none";
    });

    // Update refresh counter
    this.updateRefreshCounter();
  }

  // Check if user has pro license
  isPro() {
    const state = this.getLicenseState();
    return state.isActive;
  }

  // Get current license state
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

  // Track daily usage for free tier limitations
  trackDailyUsage() {
    const today = new Date().toDateString();
    const usage = this.getTodayUsage();

    if (usage.date !== today) {
      // Reset daily usage
      this.resetDailyUsage();
    }
  }

  // Get today's usage data
  getTodayUsage() {
    try {
      const usage = localStorage.getItem(this.dailyUsageKey);
      return usage ? JSON.parse(usage) : this.getDefaultUsage();
    } catch (error) {
      return this.getDefaultUsage();
    }
  }

  // Get default usage structure
  getDefaultUsage() {
    return {
      date: new Date().toDateString(),
      refreshCount: 0,
      lastRefresh: null,
    };
  }

  // Reset daily usage counters
  resetDailyUsage() {
    const defaultUsage = this.getDefaultUsage();
    localStorage.setItem(this.dailyUsageKey, JSON.stringify(defaultUsage));
  }

  // Check if refresh is available - FREE: 1 per day, PRO: Unlimited
  canRefresh() {
    if (this.isPro()) return true;

    const usage = this.getTodayUsage();
    return usage.refreshCount < 1; // Free tier: 1 refresh per day
  }

  // Increment refresh count
  incrementRefreshCount() {
    const usage = this.getTodayUsage();
    usage.refreshCount++;
    usage.lastRefresh = new Date().toISOString();
    localStorage.setItem(this.dailyUsageKey, JSON.stringify(usage));
    this.updateRefreshCounter();
  }

  // Check if export is available - PRO ONLY
  canExport() {
    return this.isPro(); // Export only for pro users
  }

  // Check if charts are available - FREE AND PRO
  canViewCharts() {
    return true; // Charts available for everyone
  }

  // Update refresh counter display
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

  // Get remaining refreshes for today
  getRemainingRefreshes() {
    if (this.isPro()) return "Unlimited";

    const usage = this.getTodayUsage();
    return Math.max(0, 1 - usage.refreshCount);
  }

  // Open Gumroad purchase page
  openUpgradePage() {
    chrome.tabs.create({ url: this.GUMROAD_PRODUCT_URL });
  }

  // Setup event listeners
  setupEventListeners() {
    // Listen for upgrade button clicks
    document.addEventListener("click", (e) => {
      if (
        e.target.matches("[data-upgrade-btn]") ||
        e.target.closest("[data-upgrade-btn]")
      ) {
        e.preventDefault();
        this.openUpgradePage();
      }
    });

    // Listen for refresh attempts
    document.addEventListener("click", (e) => {
      if (e.target.matches("#refreshBtn") || e.target.closest("#refreshBtn")) {
        if (!this.canRefresh()) {
          e.preventDefault();
          e.stopPropagation();
          this.showRefreshLimitMessage();
          return false;
        } else {
          // Allow refresh and increment counter
          setTimeout(() => {
            this.incrementRefreshCount();
          }, 100);
        }
      }
    });

    // Listen for export attempts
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

  // Show refresh limit message
  showRefreshLimitMessage() {
    this.showToast({
      type: "warning",
      title: "Daily Limit Reached",
      message:
        "Free users get 1 refresh per day. Upgrade to Pro for unlimited refreshes!",
      actions: [
        {
          text: "Upgrade to Pro ($1.49/month)",
          action: () => this.openUpgradePage(),
        },
      ],
    });
  }

  // Show export limit message
  showExportLimitMessage() {
    this.showToast({
      type: "info",
      title: "Export - Pro Feature",
      message:
        "Export functionality is available for Pro users. Upgrade to unlock data export!",
      actions: [
        {
          text: "Upgrade Now",
          action: () => this.openUpgradePage(),
        },
      ],
    });
  }

  // Show pro feature message
  showProFeatureMessage(featureName) {
    this.showToast({
      type: "info",
      title: `${featureName} - Pro Feature`,
      message: `Unlock ${featureName} and more with Pro subscription for just $1.49/month!`,
      actions: [
        {
          text: "Upgrade Now",
          action: () => this.openUpgradePage(),
        },
      ],
    });
  }

  // Activate license with key
  async activateLicense(licenseKey) {
    if (!licenseKey || licenseKey.trim().length === 0) {
      this.showToast({
        type: "error",
        title: "Invalid License Key",
        message: "Please enter a valid license key.",
      });
      return false;
    }

    // Show loading state
    const activateBtn = document.getElementById("activateLicenseBtn");
    if (activateBtn) {
      activateBtn.disabled = true;
      activateBtn.textContent = "Verifying...";
    }

    try {
      const isValid = await this.verifyLicenseWithGumroad(licenseKey.trim());

      if (isValid) {
        this.setLicenseState(true, licenseKey.trim());
        this.showToast({
          type: "success",
          title: "License Activated!",
          message:
            "Welcome to Instagram Tracker Pro! Unlimited refreshes and export features unlocked.",
        });

        // Close settings modal if open
        const modal = document.getElementById("settingsModal");
        if (modal) {
          modal.classList.add("hidden");
        }

        return true;
      } else {
        this.showToast({
          type: "error",
          title: "Invalid License Key",
          message:
            "The license key is invalid, expired, or has been refunded. Please check your key or purchase a new license.",
        });
        return false;
      }
    } catch (error) {
      console.error("License activation error:", error);
      this.showToast({
        type: "error",
        title: "Activation Error",
        message:
          "Failed to verify license. Please check your internet connection and try again.",
      });
      return false;
    } finally {
      // Reset button state
      if (activateBtn) {
        activateBtn.disabled = false;
        activateBtn.textContent = "Activate License";
      }
    }
  }

  // Deactivate license
  deactivateLicense() {
    localStorage.removeItem(this.localStorageKey);
    sessionStorage.removeItem("license_state");
    this.setLicenseState(false, null);

    this.showToast({
      type: "info",
      title: "License Deactivated",
      message:
        "Your Pro license has been deactivated. You now have 1 refresh per day and no export features.",
    });
  }

  // Show toast notification
  showToast({ type, title, message, actions = [] }) {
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

    // Add event listeners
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

    // Add to container
    let container = document.getElementById("toastContainer");
    if (!container) {
      container = document.createElement("div");
      container.id = "toastContainer";
      container.className = "toast-container";
      document.body.appendChild(container);
    }

    container.appendChild(toast);

    // Auto remove after 8 seconds
    setTimeout(() => {
      if (toast.parentElement) {
        toast.remove();
      }
    }, 8000);
  }

  // Get license info for display
  getLicenseInfo() {
    const state = this.getLicenseState();
    const usage = this.getTodayUsage();

    return {
      tier: state.tier,
      isActive: state.isActive,
      licenseKey: state.licenseKey,
      refreshesRemaining: this.getRemainingRefreshes(),
      canExport: this.canExport(),
      canViewCharts: this.canViewCharts(),
      usage: usage,
    };
  }
}

// Initialize license manager
window.gumroadLicenseManager = new GumroadLicenseManager();

// Export for use in other files
if (typeof module !== "undefined" && module.exports) {
  module.exports = GumroadLicenseManager;
}
