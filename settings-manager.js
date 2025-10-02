// Settings Manager - Handles all settings dialog functionality
// Connects license activation, settings save/load, and UI interactions

class SettingsManager {
  constructor() {
    this.isInitialized = false;
    this.currentSettings = null;
  }

  async init() {
    if (this.isInitialized) return;

    // Load current settings
    await this.loadSettings();

    // Setup all event listeners
    this.setupEventListeners();

    // Update UI with current settings
    this.updateSettingsUI();

    this.isInitialized = true;
    console.log("Settings Manager initialized");
  }

  async loadSettings() {
    try {
      // Get storage manager instance
      const storageManager =
        window.instagramTracker?.storage || new StorageManager();
      this.currentSettings = await storageManager.getSettings();
      console.log("Settings loaded:", this.currentSettings);
    } catch (error) {
      console.error("Error loading settings:", error);
      this.currentSettings = this.getDefaultSettings();
    }
  }

  getDefaultSettings() {
    return {
      refreshInterval: 60, // minutes
      showNotifications: true,
      autoRefresh: false,
      maxHistoryEntries: 30,
    };
  }

  updateSettingsUI() {
    // Update refresh interval dropdown
    const refreshIntervalSelect = document.getElementById("refreshInterval");
    if (refreshIntervalSelect && this.currentSettings) {
      refreshIntervalSelect.value = this.currentSettings.refreshInterval || 60;
    }

    // Update notifications checkbox
    const showNotificationsCheckbox =
      document.getElementById("showNotifications");
    if (showNotificationsCheckbox && this.currentSettings) {
      showNotificationsCheckbox.checked =
        this.currentSettings.showNotifications !== false;
    }

    // Update auto refresh if it exists
    const autoRefreshCheckbox = document.getElementById("autoRefresh");
    if (autoRefreshCheckbox && this.currentSettings) {
      autoRefreshCheckbox.checked = this.currentSettings.autoRefresh === true;
    }

    // Update usage statistics
    this.updateUsageStats();
  }

  updateUsageStats() {
    // Update today's refreshes
    if (window.monetizationManager) {
      const usage = window.monetizationManager.getTodayUsage();
      const todayRefreshesEl = document.getElementById("todayRefreshes");
      if (todayRefreshesEl) {
        todayRefreshesEl.textContent = usage.refreshCount || 0;
      }
    }

    // Update exports count (if Pro)
    const exportsCountEl = document.getElementById("exportsCount");
    if (exportsCountEl) {
      const exportsCount =
        localStorage.getItem("ig_tracker_exports_count") || 0;
      exportsCountEl.textContent = exportsCount;
    }
  }

  setupEventListeners() {
    // Wait for DOM to be ready
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () =>
        this.attachEventListeners()
      );
    } else {
      this.attachEventListeners();
    }

    // Listen for license status changes
    window.addEventListener("licenseStatusChanged", (e) => {
      this.handleLicenseStatusChange(e.detail);
    });
  }

  attachEventListeners() {
    console.log("Attaching settings event listeners...");

    // CRITICAL: License activation button
    const activateLicenseBtn = document.getElementById("activateLicenseBtn");
    const licenseKeyInput = document.getElementById("licenseKeyInput");

    if (activateLicenseBtn && licenseKeyInput) {
      console.log("Setting up license activation handlers");

      // Remove any existing listeners to prevent duplicates
      activateLicenseBtn.replaceWith(activateLicenseBtn.cloneNode(true));
      const newActivateBtn = document.getElementById("activateLicenseBtn");

      newActivateBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        console.log("License activation button clicked");
        const licenseKeyInput = document.getElementById("licenseKeyInput");
        const licenseKey = licenseKeyInput.value.trim();
        if (!licenseKey) {
          this.showMessage("Please enter a license key", "error");
          return;
        }

        if (window.monetizationManager) {
          await window.monetizationManager.activateLicense(licenseKey);
        } else {
          this.showMessage("Monetization manager not available", "error");
        }
      });

      // Enter key activation
      licenseKeyInput.replaceWith(licenseKeyInput.cloneNode(true));
      const newLicenseInput = document.getElementById("licenseKeyInput");

      newLicenseInput.addEventListener("keypress", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          newActivateBtn.click();
        }
      });
    } else {
      console.warn("License activation elements not found");
    }

    // License deactivation button
    const deactivateLicenseBtn = document.getElementById(
      "deactivateLicenseBtn"
    );
    if (deactivateLicenseBtn) {
      deactivateLicenseBtn.replaceWith(deactivateLicenseBtn.cloneNode(true));
      const newDeactivateBtn = document.getElementById("deactivateLicenseBtn");

      newDeactivateBtn.addEventListener("click", (e) => {
        e.preventDefault();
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

    // Manage billing button
    const manageBillingBtn = document.getElementById("manageBillingBtn");
    if (manageBillingBtn) {
      manageBillingBtn.replaceWith(manageBillingBtn.cloneNode(true));
      const newBillingBtn = document.getElementById("manageBillingBtn");

      newBillingBtn.addEventListener("click", (e) => {
        e.preventDefault();
        chrome.tabs.create({ url: "https://customers.gumroad.com" });
      });
    }

    // CRITICAL: Save Settings button
    const saveSettingsBtn = document.getElementById("saveSettingsBtn");
    if (saveSettingsBtn) {
      console.log("Setting up save settings handler");

      saveSettingsBtn.replaceWith(saveSettingsBtn.cloneNode(true));
      const newSaveBtn = document.getElementById("saveSettingsBtn");

      newSaveBtn.addEventListener("click", async (e) => {
        e.preventDefault();
        console.log("Save settings button clicked");
        await this.saveSettings();
      });
    } else {
      console.warn("Save settings button not found");
    }

    // Settings input change listeners
    const settingsInputs = [
      "refreshInterval",
      "showNotifications",
      "autoRefresh",
    ];

    settingsInputs.forEach((inputId) => {
      const input = document.getElementById(inputId);
      if (input) {
        input.addEventListener("change", () => {
          console.log(
            `Setting ${inputId} changed:`,
            input.value || input.checked
          );
          // Auto-save could be enabled here if desired
        });
      }
    });

    console.log("Settings event listeners attached");
  }

  async saveSettings() {
    try {
      console.log("Saving settings...");

      // Gather settings from UI
      const settings = this.gatherSettingsFromUI();
      console.log("Gathered settings:", settings);

      // Get storage manager
      const storageManager =
        window.instagramTracker?.storage || new StorageManager();

      // Save settings
      const success = await storageManager.saveSettings(settings);

      if (success) {
        this.currentSettings = settings;
        this.showMessage("Settings saved successfully!", "success");

        // Update auto refresh if the main app is available
        if (
          window.instagramTracker &&
          typeof window.instagramTracker.setupAutoRefresh === "function"
        ) {
          await window.instagramTracker.setupAutoRefresh();
        }
      } else {
        this.showMessage("Failed to save settings", "error");
      }
    } catch (error) {
      console.error("Error saving settings:", error);
      this.showMessage("Error saving settings: " + error.message, "error");
    }
  }

  gatherSettingsFromUI() {
    const settings = {};

    // Refresh interval
    const refreshIntervalSelect = document.getElementById("refreshInterval");
    if (refreshIntervalSelect) {
      settings.refreshInterval = parseInt(refreshIntervalSelect.value) || 60;
    }

    // Show notifications
    const showNotificationsCheckbox =
      document.getElementById("showNotifications");
    if (showNotificationsCheckbox) {
      settings.showNotifications = showNotificationsCheckbox.checked;
    }

    // Auto refresh
    const autoRefreshCheckbox = document.getElementById("autoRefresh");
    if (autoRefreshCheckbox) {
      settings.autoRefresh = autoRefreshCheckbox.checked;
    }

    // Max history entries (default)
    settings.maxHistoryEntries = this.currentSettings?.maxHistoryEntries || 30;

    return settings;
  }

  handleLicenseStatusChange(state) {
    console.log("License status changed in settings:", state);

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
  }

  showMessage(message, type = "info") {
    // Use existing UI components or monetization manager for toast
    if (
      window.monetizationManager &&
      typeof window.monetizationManager.showToast === "function"
    ) {
      const title =
        type === "success" ? "Success" : type === "error" ? "Error" : "Info";
      window.monetizationManager.showToast(title, message, type);
    } else if (window.instagramTracker?.ui?.showToast) {
      window.instagramTracker.ui.showToast(message, type);
    } else {
      // Fallback to console
      console.log(`${type.toUpperCase()}: ${message}`);

      // Simple alert as last resort
      if (type === "error") {
        alert("Error: " + message);
      }
    }
  }

  // Open settings modal
  openSettings() {
    const settingsModal = document.getElementById("settingsModal");
    if (settingsModal) {
      settingsModal.classList.remove("hidden");
      this.updateUsageStats(); // Refresh stats when opening
    }
  }

  // Close settings modal
  closeSettings() {
    const settingsModal = document.getElementById("settingsModal");
    if (settingsModal) {
      settingsModal.classList.add("hidden");
    }
  }

  // Reset settings to defaults
  async resetSettings() {
    if (confirm("Are you sure you want to reset all settings to defaults?")) {
      this.currentSettings = this.getDefaultSettings();
      this.updateSettingsUI();
      await this.saveSettings();
      this.showMessage("Settings reset to defaults", "info");
    }
  }

  // Export settings
  exportSettings() {
    const dataStr = JSON.stringify(this.currentSettings, null, 2);
    const dataUri =
      "data:application/json;charset=utf-8," + encodeURIComponent(dataStr);

    const exportFileDefaultName = `ig-tracker-settings-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;

    const linkElement = document.createElement("a");
    linkElement.setAttribute("href", dataUri);
    linkElement.setAttribute("download", exportFileDefaultName);
    linkElement.click();

    this.showMessage("Settings exported successfully!", "success");
  }

  // Import settings
  async importSettings(file) {
    try {
      const text = await file.text();
      const importedSettings = JSON.parse(text);

      // Validate settings structure
      if (typeof importedSettings === "object" && importedSettings !== null) {
        this.currentSettings = {
          ...this.getDefaultSettings(),
          ...importedSettings,
        };
        this.updateSettingsUI();
        await this.saveSettings();
        this.showMessage("Settings imported successfully!", "success");
      } else {
        this.showMessage("Invalid settings file format", "error");
      }
    } catch (error) {
      console.error("Error importing settings:", error);
      this.showMessage("Error importing settings: " + error.message, "error");
    }
  }

  // Get current settings (public method)
  getSettings() {
    return this.currentSettings;
  }

  // Update specific setting (public method)
  async updateSetting(key, value) {
    if (this.currentSettings) {
      this.currentSettings[key] = value;
      await this.saveSettings();
    }
  }
}

// Auto-initialize when DOM is ready
document.addEventListener("DOMContentLoaded", () => {
  // Small delay to ensure other managers are initialized
  setTimeout(async () => {
    if (!window.settingsManager) {
      window.settingsManager = new SettingsManager();
      await window.settingsManager.init();
    }
  }, 100);
});

// Also initialize if DOM is already loaded
if (document.readyState !== "loading") {
  setTimeout(async () => {
    if (!window.settingsManager) {
      window.settingsManager = new SettingsManager();
      await window.settingsManager.init();
    }
  }, 100);
}

// Global instance
window.settingsManager = window.settingsManager || null;

// Export for modules
if (typeof module !== "undefined" && module.exports) {
  module.exports = SettingsManager;
}
