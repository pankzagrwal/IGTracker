// Instagram API Handler
class InstagramAPI {
  constructor() {
    this.baseUrl = "https://www.instagram.com";
    this.graphqlUrl = "https://www.instagram.com/graphql/query";
    this.apiUrl = "https://i.instagram.com/api/v1";

    // Query hashes for Instagram GraphQL endpoints
    this.queryHashes = {
      followers: "c76146de99bb02f6415203be841dd25a",
      following: "d04b0a864b4b54837c0d870b0e77e076",
      userInfo: "5c5c631ce973ac7fb9a3b11c9aa26d8a",
    };
  }

  // Get CSRF token from cookies
  async getCsrfToken() {
    try {
      const cookie = await chrome.cookies.get({
        url: "https://www.instagram.com",
        name: "csrftoken",
      });
      return cookie?.value || null;
    } catch (error) {
      console.error("Error getting CSRF token:", error);
      return null;
    }
  }

  // Get user ID from cookies
  async getUserId() {
    try {
      const cookie = await chrome.cookies.get({
        url: "https://www.instagram.com",
        name: "ds_user_id",
      });
      return cookie?.value || null;
    } catch (error) {
      console.error("Error getting user ID:", error);
      return null;
    }
  }

  // Check if user is logged in
  async isLoggedIn() {
    const userId = await this.getUserId();
    const csrfToken = await this.getCsrfToken();
    return !!(userId && csrfToken);
  }

  // Get user info
  async getUserInfo(userId = null) {
    try {
      if (!userId) {
        userId = await this.getUserId();
      }

      if (!userId) {
        throw new Error("User not logged in");
      }

      const csrfToken = await this.getCsrfToken();

      const response = await fetch(`${this.apiUrl}/users/${userId}/info/`, {
        headers: {
          "x-asbd-id": "437806",
          "x-csrftoken": csrfToken,
          "x-ig-app-id": "936619743392459",
          "x-instagram-ajax": "1",
          "x-requested-with": "XMLHttpRequest",
        },
      });

      if (!response.ok) {
        throw new Error(`Failed to get user info: ${response.status}`);
      }

      const data = await response.json();
      return data.user;
    } catch (error) {
      console.error("Error getting user info:", error);
      throw error;
    }
  }

  // Generic function to fetch followers/following
  async fetchUserList(userId, listType = "followers", maxPages = 200) {
    try {
      const csrfToken = await this.getCsrfToken();
      if (!csrfToken) {
        throw new Error("CSRF token not found");
      }

      const queryHash = this.queryHashes[listType];
      const edgeType =
        listType === "followers" ? "edge_followed_by" : "edge_follow";

      let allUsers = [];
      let after = null;
      let hasNextPage = true;
      let pageCount = 0;

      while (hasNextPage && pageCount < maxPages) {
        try {
          const variables = {
            id: userId,
            first: 50,
            after: after,
          };

          const response = await fetch(
            `${
              this.graphqlUrl
            }?query_hash=${queryHash}&variables=${encodeURIComponent(
              JSON.stringify(variables)
            )}`,
            {
              headers: {
                "x-csrftoken": csrfToken,
                "x-instagram-ajax": "1",
                "x-requested-with": "XMLHttpRequest",
              },
            }
          );

          if (!response.ok) {
            throw new Error(
              `Failed at page number ${pageCount + 1}. HTTP status ${
                response.status
              } ${response.statusText}.`
            );
          }

          let data;
          try {
            data = await response.json();
          } catch (parseError) {
            throw new Error(
              `Failed at page number ${pageCount + 1}.`,
              parseError
            );
          }

          const edges = data.data.user[edgeType].edges;
          const pageInfo = data.data.user[edgeType].page_info;

          hasNextPage = pageInfo.has_next_page;
          after = pageInfo.end_cursor;

          const users = edges.map((edge) => ({
            id: edge.node.id,
            username: edge.node.username,
            full_name: edge.node.full_name,
            profile_pic_url: edge.node.profile_pic_url,
            is_verified: edge.node.is_verified,
            is_private: edge.node.is_private,
            following: edge.node.followed_by_viewer,
            requested: edge.node.requested_by_viewer,
          }));

          allUsers = allUsers.concat(users);
          pageCount++;

          // Add delay to avoid rate limiting
          const delay = this.getRandomDelay(500, 1000);
          console.log(
            `Loaded ${allUsers.length} ${listType}... Waiting ${delay}ms to avoid rate limiting`
          );
          await this.sleep(delay);
        } catch (error) {
          console.error(`Error at page number ${pageCount + 1}:`, error);
          throw error;
        }
      }

      console.log(`Fetched ${allUsers.length} ${listType}`);
      return allUsers;
    } catch (error) {
      console.error(`Error fetching ${listType}:`, error);
      throw error;
    }
  }

  // Get followers
  async getFollowers(userId, maxPages = 200) {
    return this.fetchUserList(userId, "followers", maxPages);
  }

  // Get following
  async getFollowing(userId, maxPages = 200) {
    return this.fetchUserList(userId, "following", maxPages);
  }

  // Unfollow user
  async unfollowUser(userId) {
    try {
      const csrfToken = await this.getCsrfToken();

      const response = await fetch(
        `${this.baseUrl}/web/friendships/${userId}/unfollow/`,
        {
          method: "POST",
          headers: {
            "x-csrftoken": csrfToken,
            "x-instagram-ajax": "1",
            "x-requested-with": "XMLHttpRequest",
          },
        }
      );

      const result = await response.json();
      return result.status === "ok";
    } catch (error) {
      console.error("Error unfollowing user:", error);
      return false;
    }
  }

  // Follow user
  async followUser(userId) {
    try {
      const csrfToken = await this.getCsrfToken();

      const response = await fetch(
        `${this.baseUrl}/web/friendships/${userId}/follow/`,
        {
          method: "POST",
          headers: {
            "x-csrftoken": csrfToken,
            "x-instagram-ajax": "1",
            "x-requested-with": "XMLHttpRequest",
          },
        }
      );

      const result = await response.json();
      return result.status === "ok";
    } catch (error) {
      console.error("Error following user:", error);
      return false;
    }
  }

  // Utility functions
  sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  getRandomDelay(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  // Process and analyze followers data
  async processFollowersData(userId) {
    try {
      console.log("Starting data processing...");

      // Get current user info
      const userInfo = await this.getUserInfo(userId);

      // Check if account has too many followers/following (over 10k combined)
      const totalCount = userInfo.follower_count + userInfo.following_count;
      if (totalCount > 10000) {
        return {
          error: "overlimit",
          count: totalCount,
          userInfo,
        };
      }

      // Get stored data for comparison
      const storedData = await chrome.storage.local.get(userId);
      let previousFollowers = [];
      let previousFollowing = [];

      if (storedData[userId]) {
        previousFollowers = storedData[userId].followers || [];
        previousFollowing = storedData[userId].followings || [];
      }

      // Fetch current data
      console.log("Fetching current followers...");
      const currentFollowers = await this.getFollowers(userId);

      console.log("Fetching current following...");
      const currentFollowing = await this.getFollowing(userId);

      // Analyze changes
      const lostFollowers = previousFollowers.filter(
        (prev) => !currentFollowers.find((curr) => curr.id === prev.id)
      );

      const newFollowers = currentFollowers.filter(
        (curr) => !previousFollowers.find((prev) => prev.id === curr.id)
      );

      const notFollowingMeBack = currentFollowing.filter(
        (following) =>
          !currentFollowers.find((follower) => follower.id === following.id)
      );

      const iAmNotFollowingBack = currentFollowers.filter(
        (follower) =>
          !currentFollowing.find((following) => following.id === follower.id)
      );

      const mutualFollowers = currentFollowers.filter((follower) =>
        currentFollowing.find((following) => following.id === follower.id)
      );

      // Prepare result
      const result = {
        userInfo,
        followers: currentFollowers,
        followings: currentFollowing,
        lostFollowers,
        newFollowers,
        notFollowingMeBack,
        iAmNotFollowingBack,
        mutualFollowers,
        timeStamp: new Date().toISOString(),
      };

      // Store data
      await chrome.storage.local.set({
        [userId]: result,
      });

      // Store analytics history
      const historyKey = `history_${userId}`;
      const history = await chrome.storage.local.get(historyKey);
      const historyData = history[historyKey] || [];

      historyData.push({
        date: new Date().toISOString(),
        followersCount: currentFollowers.length,
        followingCount: currentFollowing.length,
        lostFollowersCount: lostFollowers.length,
        newFollowersCount: newFollowers.length,
      });

      // Keep only last 30 entries
      if (historyData.length > 30) {
        historyData.splice(0, historyData.length - 30);
      }

      await chrome.storage.local.set({
        [historyKey]: historyData,
      });

      return result;
    } catch (error) {
      console.error("Error processing followers data:", error);
      throw error;
    }
  }
}
