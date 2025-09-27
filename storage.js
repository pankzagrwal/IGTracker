// Storage Helper Functions
class StorageManager {
  constructor() {
    this.storageKeys = {
      USER_DATA: "userData",
      SETTINGS: "settings",
      HISTORY: "history",
      ANALYTICS: "analytics",
    };
  }

  // Get user data
  async getUserData(userId) {
    try {
      const result = await chrome.storage.local.get(userId);
      return result[userId] || null;
    } catch (error) {
      console.error("Error getting user data:", error);
      return null;
    }
  }

  // Save user data
  async saveUserData(userId, data) {
    try {
      await chrome.storage.local.set({
        [userId]: {
          ...data,
          timeStamp: new Date().toISOString(),
        },
      });
      return true;
    } catch (error) {
      console.error("Error saving user data:", error);
      return false;
    }
  }

  // Get analytics history
  async getAnalyticsHistory(userId) {
    try {
      const historyKey = `history_${userId}`;
      const result = await chrome.storage.local.get(historyKey);
      return result[historyKey] || [];
    } catch (error) {
      console.error("Error getting analytics history:", error);
      return [];
    }
  }

  // Save analytics history
  async saveAnalyticsHistory(userId, historyData) {
    try {
      const historyKey = `history_${userId}`;
      await chrome.storage.local.set({
        [historyKey]: historyData,
      });
      return true;
    } catch (error) {
      console.error("Error saving analytics history:", error);
      return false;
    }
  }

  // Get settings
  async getSettings() {
    try {
      const result = await chrome.storage.sync.get(this.storageKeys.SETTINGS);
      return result[this.storageKeys.SETTINGS] || this.getDefaultSettings();
    } catch (error) {
      console.error("Error getting settings:", error);
      return this.getDefaultSettings();
    }
  }

  // Save settings
  async saveSettings(settings) {
    try {
      await chrome.storage.sync.set({
        [this.storageKeys.SETTINGS]: settings,
      });
      return true;
    } catch (error) {
      console.error("Error saving settings:", error);
      return false;
    }
  }

  // Get default settings
  getDefaultSettings() {
    return {
      refreshInterval: 60, // minutes
      showNotifications: true,
      darkMode: false,
      autoRefresh: false,
      maxHistoryEntries: 30,
    };
  }

  // Clear all data
  async clearAllData() {
    try {
      await chrome.storage.local.clear();
      await chrome.storage.sync.clear();
      return true;
    } catch (error) {
      console.error("Error clearing data:", error);
      return false;
    }
  }

  // Get storage usage
  async getStorageUsage() {
    try {
      const localUsage = await chrome.storage.local.getBytesInUse();
      const syncUsage = await chrome.storage.sync.getBytesInUse();

      return {
        local: localUsage,
        sync: syncUsage,
        total: localUsage + syncUsage,
      };
    } catch (error) {
      console.error("Error getting storage usage:", error);
      return { local: 0, sync: 0, total: 0 };
    }
  }

  // Export data
  async exportData(userId) {
    try {
      const userData = await this.getUserData(userId);
      const historyData = await this.getAnalyticsHistory(userId);
      const settings = await this.getSettings();

      return {
        userData,
        historyData,
        settings,
        exportDate: new Date().toISOString(),
      };
    } catch (error) {
      console.error("Error exporting data:", error);
      return null;
    }
  }

  // Import data
  async importData(data) {
    try {
      if (data.userData && data.userData.userInfo) {
        const userId = data.userData.userInfo.id || data.userData.userInfo.pk;
        if (userId) {
          await this.saveUserData(userId, data.userData);
        }
      }

      if (data.historyData && data.userData?.userInfo?.id) {
        const userId = data.userData.userInfo.id || data.userData.userInfo.pk;
        await this.saveAnalyticsHistory(userId, data.historyData);
      }

      if (data.settings) {
        await this.saveSettings(data.settings);
      }

      return true;
    } catch (error) {
      console.error("Error importing data:", error);
      return false;
    }
  }

  // Cleanup old data
  async cleanupOldData(daysToKeep = 30) {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

      const allData = await chrome.storage.local.get();
      const keysToRemove = [];

      for (const [key, value] of Object.entries(allData)) {
        if (key.startsWith("history_") && Array.isArray(value)) {
          // Clean up old history entries
          const filteredHistory = value.filter((entry) => {
            const entryDate = new Date(entry.date);
            return entryDate > cutoffDate;
          });

          if (filteredHistory.length !== value.length) {
            if (filteredHistory.length === 0) {
              keysToRemove.push(key);
            } else {
              await chrome.storage.local.set({ [key]: filteredHistory });
            }
          }
        } else if (value && value.timeStamp) {
          // Check if main data is too old
          const dataDate = new Date(value.timeStamp);
          if (dataDate < cutoffDate) {
            keysToRemove.push(key);
          }
        }
      }

      if (keysToRemove.length > 0) {
        await chrome.storage.local.remove(keysToRemove);
      }

      return true;
    } catch (error) {
      console.error("Error cleaning up old data:", error);
      return false;
    }
  }

  // Format data size
  formatDataSize(bytes) {
    if (bytes === 0) return "0 B";

    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  }

  // Get data summary
  async getDataSummary() {
    try {
      const allData = await chrome.storage.local.get();
      const usage = await this.getStorageUsage();

      let userCount = 0;
      let historyEntries = 0;
      let lastUpdate = null;

      for (const [key, value] of Object.entries(allData)) {
        if (key.startsWith("history_")) {
          historyEntries += Array.isArray(value) ? value.length : 0;
        } else if (value && value.userInfo) {
          userCount++;
          if (value.timeStamp) {
            const updateDate = new Date(value.timeStamp);
            if (!lastUpdate || updateDate > lastUpdate) {
              lastUpdate = updateDate;
            }
          }
        }
      }

      return {
        userCount,
        historyEntries,
        lastUpdate,
        storageUsage: usage,
        formattedUsage: this.formatDataSize(usage.total),
      };
    } catch (error) {
      console.error("Error getting data summary:", error);
      return {
        userCount: 0,
        historyEntries: 0,
        lastUpdate: null,
        storageUsage: { local: 0, sync: 0, total: 0 },
        formattedUsage: "0 B",
      };
    }
  }
}
