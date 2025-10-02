// UI Manager - Handles UI initialization, event listeners, and interactions
// Consolidates all UI-related code from dashboard.js

class UIManager {
  constructor() {
    this.initialized = false;
  }

  init() {
    if (this.initialized) return;

    this.setupEventListeners();
    this.initializeComponents();
    this.initialized = true;
  }

  setupEventListeners() {
    document.addEventListener("DOMContentLoaded", () => {
      this.setupLicenseHandlers();
      this.setupExportHandlers();
      this.setupCardInteractions();
      this.setupRefreshAnimation();
      this.setupModalHandlers();
    });

    // License status changes
    window.addEventListener("licenseStatusChanged", (e) => {
      this.handleLicenseStatusChange(e.detail);
    });
  }

  setupLicenseHandlers() {
    // License activation
    const activateLicenseBtn = document.getElementById("activateLicenseBtn");
    const licenseKeyInput = document.getElementById("licenseKeyInput");

    if (activateLicenseBtn && licenseKeyInput) {
      activateLicenseBtn.addEventListener("click", async () => {
        const licenseKey = licenseKeyInput.value.trim();
        if (window.monetizationManager) {
          await window.monetizationManager.activateLicense(licenseKey);
        }
      });

      // Enter key activation
      licenseKeyInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
          activateLicenseBtn.click();
        }
      });
    }

    // License deactivation
    const deactivateLicenseBtn = document.getElementById(
      "deactivateLicenseBtn"
    );
    if (deactivateLicenseBtn) {
      deactivateLicenseBtn.addEventListener("click", () => {
        if (
          confirm(
            "Are you sure you want to deactivate your Pro license? You will lose unlimited refreshes and export features."
          )
        ) {
          if (window.monetizationManager) {
            window.monetizationManager.deactivateLicense();
          }
        }
      });
    }

    // Manage billing
    const manageBillingBtn = document.getElementById("manageBillingBtn");
    if (manageBillingBtn) {
      manageBillingBtn.addEventListener("click", () => {
        chrome.tabs.create({ url: "https://customers.gumroad.com" });
      });
    }
  }

  setupExportHandlers() {
    // Initialize export manager
    if (window.dataExportManager) {
      window.dataExportManager.setupEventListeners();
    }
  }

  setupCardInteractions() {
    // Analytics card animations and selection
    document.querySelectorAll(".analytics-card").forEach((card) => {
      card.addEventListener("click", () => {
        // Remove active class from all cards
        document
          .querySelectorAll(".analytics-card")
          .forEach((c) => c.classList.remove("active"));

        // Add active class to clicked card
        card.classList.add("active");

        // Update list title based on selected card
        const listTitle = document.getElementById("listTitle");
        const cardTitle = card.querySelector("h3").textContent;
        if (listTitle) {
          listTitle.textContent = `👥 ${cardTitle}`;
        }

        // Trigger category change if dashboard app exists
        if (window.instagramTracker && card.dataset.category) {
          window.instagramTracker.selectCategory(card.dataset.category);
        }
      });

      // Add hover effects
      card.addEventListener("mouseenter", () => {
        if (!card.classList.contains("active")) {
          card.style.transform = "translateY(-4px)";
        }
      });

      card.addEventListener("mouseleave", () => {
        if (!card.classList.contains("active")) {
          card.style.transform = "";
        }
      });
    });
  }

  setupRefreshAnimation() {
    const refreshBtn = document.getElementById("refreshBtn");
    if (refreshBtn) {
      refreshBtn.addEventListener("click", () => {
        const icon = refreshBtn.querySelector(".refresh-icon");
        if (icon) {
          icon.style.animation = "spin 1s linear infinite";
          setTimeout(() => {
            icon.style.animation = "";
          }, 2000);
        }

        // Add loading state
        refreshBtn.disabled = true;
        refreshBtn.classList.add("loading");

        // Remove loading state after operation
        setTimeout(() => {
          refreshBtn.disabled = false;
          refreshBtn.classList.remove("loading");
        }, 3000);
      });
    }
  }

  setupModalHandlers() {
    // Settings modal
    const settingsBtn = document.getElementById("settingsBtn");
    const settingsModal = document.getElementById("settingsModal");
    const closeSettingsBtn = document.getElementById("closeSettingsBtn");

    if (settingsBtn && settingsModal) {
      settingsBtn.addEventListener("click", () => {
        settingsModal.classList.remove("hidden");
        this.updateUsageStats();
      });
    }

    if (closeSettingsBtn && settingsModal) {
      closeSettingsBtn.addEventListener("click", () => {
        settingsModal.classList.add("hidden");
      });
    }

    // Close modal on backdrop click
    if (settingsModal) {
      settingsModal.addEventListener("click", (e) => {
        if (e.target === settingsModal) {
          settingsModal.classList.add("hidden");
        }
      });
    }

    // Escape key to close modals
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal:not(.hidden)").forEach((modal) => {
          modal.classList.add("hidden");
        });
      }
    });
  }

  handleLicenseStatusChange(state) {
    console.log("License status changed:", state);

    // Update license display in settings
    const currentLicenseKey = document.getElementById("currentLicenseKey");
    if (currentLicenseKey && state.licenseKey) {
      currentLicenseKey.value = state.licenseKey;
    }

    // Clear license input when activated
    const licenseKeyInput = document.getElementById("licenseKeyInput");
    if (state.isActive && licenseKeyInput) {
      licenseKeyInput.value = "";
    }

    // Update usage statistics
    this.updateUsageStats();

    // Show celebration animation for new Pro users
    if (state.isActive) {
      this.showProUnlockedAnimation();
    }
  }

  updateUsageStats() {
    if (window.monetizationManager) {
      const usage = window.monetizationManager.getTodayUsage();
      const todayRefreshes = document.getElementById("todayRefreshes");
      if (todayRefreshes) {
        todayRefreshes.textContent = usage.refreshCount;
      }

      const licenseInfo = window.monetizationManager.getLicenseInfo();
      const refreshCount = document.getElementById("refreshCount");
      if (refreshCount) {
        if (licenseInfo.isActive) {
          refreshCount.textContent = "∞";
        } else {
          refreshCount.textContent = licenseInfo.refreshesRemaining;
        }
      }
    }
  }

  showProUnlockedAnimation() {
    const dashboard = document.getElementById("dashboard");
    if (dashboard) {
      dashboard.classList.add("pro-unlocked");
      setTimeout(() => {
        dashboard.classList.remove("pro-unlocked");
      }, 600);
    }
  }

  initializeComponents() {
    // Initialize progress bar
    this.initProgressBar();

    // Initialize smooth scrolling
    this.initSmoothScrolling();

    // Initialize keyboard shortcuts
    this.initKeyboardShortcuts();

    // Initialize tooltips
    this.initTooltips();
  }

  initProgressBar() {
    const progressFill = document.getElementById("progressFill");
    if (progressFill) {
      // Animate progress bar on page load
      let progress = 0;
      const interval = setInterval(() => {
        progress += Math.random() * 15;
        if (progress >= 90) progress = 90;
        progressFill.style.width = `${progress}%`;

        if (progress >= 90) {
          clearInterval(interval);
          progressFill.style.width = "100%";
        }
      }, 200);
    }
  }

  initSmoothScrolling() {
    // Add smooth scrolling for anchor links
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener("click", function (e) {
        e.preventDefault();
        const target = document.querySelector(this.getAttribute("href"));
        if (target) {
          target.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      });
    });
  }

  initKeyboardShortcuts() {
    document.addEventListener("keydown", (e) => {
      // Ctrl/Cmd + R for refresh (prevent default browser refresh)
      if ((e.ctrlKey || e.metaKey) && e.key === "r") {
        e.preventDefault();
        const refreshBtn = document.getElementById("refreshBtn");
        if (refreshBtn && !refreshBtn.disabled) {
          refreshBtn.click();
        }
      }

      // Ctrl/Cmd + , for settings
      if ((e.ctrlKey || e.metaKey) && e.key === ",") {
        e.preventDefault();
        const settingsBtn = document.getElementById("settingsBtn");
        if (settingsBtn) {
          settingsBtn.click();
        }
      }

      // Ctrl/Cmd + E for export (Pro only)
      if ((e.ctrlKey || e.metaKey) && e.key === "e") {
        e.preventDefault();
        if (
          window.monetizationManager &&
          window.monetizationManager.canExport()
        ) {
          const exportBtn = document.getElementById("exportBtn");
          if (exportBtn) {
            exportBtn.click();
          }
        }
      }
    });
  }

  initTooltips() {
    // Add tooltips to Pro features when locked
    document.querySelectorAll("[data-pro-feature]").forEach((element) => {
      if (!window.monetizationManager || !window.monetizationManager.isPro()) {
        element.addEventListener("mouseenter", (e) => {
          this.showTooltip(e.target, "Pro Feature - Upgrade to unlock");
        });

        element.addEventListener("mouseleave", (e) => {
          this.hideTooltip();
        });
      }
    });
  }

  showTooltip(element, text) {
    const tooltip = document.createElement("div");
    tooltip.className = "tooltip";
    tooltip.textContent = text;
    document.body.appendChild(tooltip);

    const rect = element.getBoundingClientRect();
    tooltip.style.left = `${rect.left + rect.width / 2}px`;
    tooltip.style.top = `${rect.top - tooltip.offsetHeight - 8}px`;
    tooltip.style.transform = "translateX(-50%)";

    setTimeout(() => {
      tooltip.classList.add("visible");
    }, 10);

    this.currentTooltip = tooltip;
  }

  hideTooltip() {
    if (this.currentTooltip) {
      this.currentTooltip.remove();
      this.currentTooltip = null;
    }
  }

  // Show loading screen with custom message
  showLoadingScreen(message = "Loading...") {
    const loadingScreen = document.getElementById("loadingScreen");
    const loadingStatus = document.getElementById("loadingStatus");

    if (loadingScreen) {
      loadingScreen.classList.remove("hidden");
    }

    if (loadingStatus) {
      loadingStatus.textContent = message;
    }
  }

  // Hide loading screen
  hideLoadingScreen() {
    const loadingScreen = document.getElementById("loadingScreen");
    if (loadingScreen) {
      loadingScreen.classList.add("hidden");
    }
  }

  // Show dashboard
  showDashboard() {
    document.getElementById("loadingScreen")?.classList.add("hidden");
    document.getElementById("loginPrompt")?.classList.add("hidden");
    document.getElementById("dashboard")?.classList.remove("hidden");
  }

  // Show login prompt
  showLoginPrompt() {
    document.getElementById("loadingScreen")?.classList.add("hidden");
    document.getElementById("dashboard")?.classList.add("hidden");
    document.getElementById("loginPrompt")?.classList.remove("hidden");
  }

  // Update loading progress
  updateProgress(percentage) {
    const progressFill = document.getElementById("progressFill");
    if (progressFill) {
      progressFill.style.width = `${percentage}%`;
    }
  }

  // Update loading status message
  updateStatus(message) {
    const loadingStatus = document.getElementById("loadingStatus");
    if (loadingStatus) {
      loadingStatus.textContent = message;
    }
  }

  // Add visual feedback for user interactions
  addInteractionFeedback(element, type = "click") {
    if (type === "click") {
      element.style.transform = "scale(0.95)";
      setTimeout(() => {
        element.style.transform = "";
      }, 150);
    }
  }

  // Format numbers for display
  formatNumber(num) {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + "M";
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + "K";
    }
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  // Animate number counting
  animateNumber(element, targetNumber, duration = 1000) {
    const startNumber = 0;
    const increment = targetNumber / (duration / 16); // 60 FPS
    let currentNumber = startNumber;

    const timer = setInterval(() => {
      currentNumber += increment;
      if (currentNumber >= targetNumber) {
        currentNumber = targetNumber;
        clearInterval(timer);
      }
      element.textContent = this.formatNumber(Math.floor(currentNumber));
    }, 16);
  }

  // Scroll to element smoothly
  scrollToElement(element, offset = 0) {
    if (typeof element === "string") {
      element = document.querySelector(element);
    }

    if (element) {
      const elementPosition = element.offsetTop - offset;
      window.scrollTo({
        top: elementPosition,
        behavior: "smooth",
      });
    }
  }

  // Debounce utility for search inputs
  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  // Clean up resources
  cleanup() {
    // Remove event listeners
    if (this.currentTooltip) {
      this.currentTooltip.remove();
    }

    // Clear any intervals or timeouts
    // Add cleanup code as needed
  }
}

// Global instance
window.uiManager = new UIManager();

// Auto-initialize when DOM is loaded
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    window.uiManager.init();
  });
} else {
  window.uiManager.init();
}

// Export for modules
if (typeof module !== "undefined" && module.exports) {
  module.exports = UIManager;
}
