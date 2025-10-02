// UI Components and Utilities
let chartInstance;
class UIComponents {
  constructor() {
    this.toastContainer = null;
    this.toastCount = 0;
    this.modals = new Map();
  }

  // Initialize toast container
  initToastContainer() {
    this.toastContainer = document.getElementById("toastContainer");
    if (!this.toastContainer) {
      this.toastContainer = document.createElement("div");
      this.toastContainer.id = "toastContainer";
      this.toastContainer.className = "toast-container";
      document.body.appendChild(this.toastContainer);
    }
  }

  // Show toast notification
  showToast(message, type = "info", duration = 5000) {
    this.initToastContainer();

    const toast = document.createElement("div");
    toast.className = `toast ${type}`;
    toast.setAttribute("data-toast-id", this.toastCount++);

    const icons = {
      success: "✅",
      error: "❌",
      warning: "⚠️",
      info: "ℹ️",
    };

    toast.innerHTML = `
        <div class="toast-icon">${icons[type] || icons.info}</div>
        <div class="toast-message">${message}</div>
        <button class="toast-close">×</button>
      `;

    // Add close button event
    const closeBtn = toast.querySelector(".toast-close");
    closeBtn.addEventListener("click", () => {
      this.removeToast(toast);
    });

    this.toastContainer.appendChild(toast);

    // Auto remove after duration
    if (duration > 0) {
      setTimeout(() => {
        this.removeToast(toast);
      }, duration);
    }

    return toast;
  }

  // Remove toast
  removeToast(toast) {
    if (toast && toast.parentNode) {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(100%)";
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }
  }

  // Show loading spinner
  showLoading(element, text = "Loading...") {
    const spinner = document.createElement("div");
    spinner.className = "loading-overlay";
    spinner.innerHTML = `
        <div class="loading-content">
          <div class="loading-spinner"></div>
          <p>${text}</p>
        </div>
      `;
    element.appendChild(spinner);
    return spinner;
  }

  // Hide loading spinner
  hideLoading(element) {
    const spinner = element.querySelector(".loading-overlay");
    if (spinner) {
      spinner.remove();
    }
  }

  // Format number with commas
  formatNumber(num) {
    if (num >= 1000000) {
      return (num / 1000000).toFixed(1) + "M";
    } else if (num >= 1000) {
      return (num / 1000).toFixed(1) + "K";
    }
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  // Format relative time
  formatRelativeTime(dateString) {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;

    const diffMinutes = Math.floor(diffMs / (1000 * 60));
    const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    const diffWeeks = Math.floor(diffDays / 7);
    const diffMonths = Math.floor(diffDays / 30);

    if (diffMinutes < 1) {
      return "Just now";
    } else if (diffMinutes < 60) {
      return `${diffMinutes}m ago`;
    } else if (diffHours < 24) {
      return `${diffHours}h ago`;
    } else if (diffDays < 7) {
      return `${diffDays}d ago`;
    } else if (diffWeeks < 4) {
      return `${diffWeeks}w ago`;
    } else if (diffMonths < 12) {
      return `${diffMonths}mo ago`;
    } else {
      return date.toLocaleDateString();
    }
  }

  // Create user item HTML
  createUserItem(user, showUnfollowButton = false, index = 0) {
    const userItem = document.createElement("div");
    userItem.className = "user-item";
    userItem.setAttribute("data-user-id", user.id);
    userItem.setAttribute("data-username", user.username);

    const badges = [];
    if (user.is_verified)
      badges.push('<div title="verified" class="badge badge-verified">✓</div>');
    if (user.is_private)
      badges.push('<div title="private" class="badge badge-private">🔒</div>');

    const unfollowButton = showUnfollowButton
      ? `<button class="btn btn-unfollow" data-user-id="${user.id}">Unfollow</button>`
      : "";

    userItem.innerHTML = `
        <div class="user-avatar">
          <img crossorigin="anonymous"  src="${user.profile_pic_url}" alt="${
      user.username
    }" 
               onerror="this.src='data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAiIGhlaWdodD0iNDAiIHZpZXdCb3g9IjAgMCA0MCA0MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPGNpcmNsZSBjeD0iMjAiIGN5PSIyMCIgcj0iMjAiIGZpbGw9IiNFNUU3RUIiLz4KPHBhdGggZD0iTTIwIDIwQzIyLjc2MTQgMjAgMjUgMTcuNzYxNCAyNSAxNUMyNSAxMi4yMzg2IDIyLjc2MTQgMTAgMjAgMTBDMTcuMjM4NiAxMCAxNSAxMi4yMzg2IDE1IDE1QzE1IDE3Ljc2MTQgMTcuMjM4NiAyMCAyMCAyMFoiIGZpbGw9IiM5Q0EzQUYiLz4KPHBhdGggZD0iTTMwIDMwQzMwIDI1LjAyOTQgMjUuNTIyOCAyMSAyMCAyMUMxNC40NzcyIDIxIDEwIDI1LjAyOTQgMTAgMzBIMzBaIiBmaWxsPSIjOUNBM0FGIi8+Cjwvc3ZnPgo='">
        </div>
        <div class="user-info">
          <a href="https://www.instagram.com/${
            user.username
          }" target="_blank" class="user-username">
            @${user.username}
          </a>
          <span class="user-fullname">${user.full_name || "No full name"}</span>
        </div>
        <div class="user-badges">
          ${badges.join("")}
        </div>
        <div class="user-actions">
          ${unfollowButton}
        </div>
      `;

    // Add animation delay
    userItem.style.animationDelay = `${index * 50}ms`;

    return userItem;
  }

  // Create modal
  createModal(id, title, content, options = {}) {
    const modal = document.createElement("div");
    modal.id = id;
    modal.className = "modal";

    const size = options.size || "medium";
    const closable = options.closable !== false;

    modal.innerHTML = `
        <div class="modal-content ${size}">
          <div class="modal-header">
            <h3>${title}</h3>
            ${
              closable
                ? '<button class="btn btn-icon modal-close">×</button>'
                : ""
            }
          </div>
          <div class="modal-body">
            ${content}
          </div>
          ${
            options.footer
              ? `<div class="modal-footer">${options.footer}</div>`
              : ""
          }
        </div>
      `;

    // Add close functionality
    if (closable) {
      const closeBtn = modal.querySelector(".modal-close");
      closeBtn.addEventListener("click", () => {
        this.hideModal(id);
      });

      // Close on backdrop click
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          this.hideModal(id);
        }
      });

      // Close on Escape key
      const escapeHandler = (e) => {
        if (e.key === "Escape") {
          this.hideModal(id);
          document.removeEventListener("keydown", escapeHandler);
        }
      };
      document.addEventListener("keydown", escapeHandler);
    }

    document.body.appendChild(modal);
    this.modals.set(id, modal);

    return modal;
  }

  // Show modal
  showModal(id) {
    const modal = this.modals.get(id) || document.getElementById(id);
    if (modal) {
      modal.classList.remove("hidden");
      modal.classList.add("fade-in");
      document.body.style.overflow = "hidden";
    }
  }

  // Hide modal
  hideModal(id) {
    const modal = this.modals.get(id) || document.getElementById(id);
    if (modal) {
      modal.classList.add("fade-out");
      setTimeout(() => {
        modal.classList.add("hidden");
        modal.classList.remove("fade-in", "fade-out");
        document.body.style.overflow = "";
      }, 300);
    }
  }

  // Create chart using Chart.js
  createChart(canvasElement, data, options = {}) {
    const ctx = canvasElement.getContext("2d");

    const defaultOptions = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          display: true,
          position: "top",
        },
        tooltip: {
          mode: "index",
          intersect: false,
        },
      },
      scales: {
        x: {
          display: true,
          grid: {
            color: "rgba(0, 0, 0, 0.1)",
          },
        },
        y: {
          display: true,
          grid: {
            color: "rgba(0, 0, 0, 0.1)",
          },
          beginAtZero: true,
        },
      },
    };
    if (chartInstance) {
      chartInstance.destroy();
    }
    chartInstance = new Chart(ctx, {
      type: options.type || "line",
      data: data,
      options: { ...defaultOptions, ...options },
    });
    return chartInstance;
  }

  // Debounce function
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

  // Throttle function
  throttle(func, limit) {
    let inThrottle;
    return function () {
      const args = arguments;
      const context = this;
      if (!inThrottle) {
        func.apply(context, args);
        inThrottle = true;
        setTimeout(() => (inThrottle = false), limit);
      }
    };
  }

  // Copy to clipboard
  async copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      this.showToast("Copied to clipboard!", "success");
      return true;
    } catch (err) {
      console.error("Failed to copy text: ", err);
      this.showToast("Failed to copy to clipboard", "error");
      return false;
    }
  }

  // Download data as JSON
  downloadJSON(data, filename) {
    const dataStr = JSON.stringify(data, null, 2);
    const dataUri =
      "data:application/json;charset=utf-8," + encodeURIComponent(dataStr);

    const exportFileDefaultName = filename || "instagram-tracker-data.json";

    const linkElement = document.createElement("a");
    linkElement.setAttribute("href", dataUri);
    linkElement.setAttribute("download", exportFileDefaultName);
    linkElement.click();
  }

  // Download data as CSV
  downloadCSV(data, filename, headers) {
    if (!Array.isArray(data) || data.length === 0) {
      this.showToast("No data to export", "warning");
      return;
    }

    const csvHeaders = headers || Object.keys(data[0]);
    const csvContent = [
      csvHeaders.join(","),
      ...data.map((row) =>
        csvHeaders
          .map((header) => {
            const value = row[header] || "";
            // Escape commas and quotes in CSV values
            return typeof value === "string" &&
              (value.includes(",") || value.includes('"'))
              ? `"${value.replace(/"/g, '""')}"`
              : value;
          })
          .join(",")
      ),
    ].join("\n");

    const dataUri =
      "data:text/csv;charset=utf-8," + encodeURIComponent(csvContent);

    const linkElement = document.createElement("a");
    linkElement.setAttribute("href", dataUri);
    linkElement.setAttribute(
      "download",
      filename || "instagram-tracker-data.csv"
    );
    linkElement.click();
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

  // Show/Hide loading state for buttons
  setButtonLoading(button, loading, originalText = "") {
    if (loading) {
      button.disabled = true;
      button.dataset.originalText = button.textContent;
      button.innerHTML = '<span class="loading-spinner"></span> Loading...';
    } else {
      button.disabled = false;
      button.textContent = button.dataset.originalText || originalText;
    }
  }

  // Smooth scroll to element
  scrollToElement(element, offset = 0) {
    const elementPosition = element.offsetTop - offset;
    window.scrollTo({
      top: elementPosition,
      behavior: "smooth",
    });
  }

  // Get contrast color (black or white) for background
  getContrastColor(hexColor) {
    // Remove # if present
    hexColor = hexColor.replace("#", "");

    // Convert to RGB
    const r = parseInt(hexColor.substr(0, 2), 16);
    const g = parseInt(hexColor.substr(2, 2), 16);
    const b = parseInt(hexColor.substr(4, 2), 16);

    // Calculate luminance
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    // Return black for light backgrounds, white for dark backgrounds
    return luminance > 0.5 ? "#000000" : "#ffffff";
  }

  // Apply theme
  applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }

  // Get saved theme
  getSavedTheme() {
    return (
      localStorage.getItem("theme") ||
      (window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light")
    );
  }
}
