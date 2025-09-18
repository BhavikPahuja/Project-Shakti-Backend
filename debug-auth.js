import axios from "axios";
import jwt from "jsonwebtoken";

const BASE_URL = "http://localhost:5000/api";

async function debugAuthTest() {
  try {
    console.log("🔍 Debugging JWT Authentication Issue\n");

    // Step 1: Register a test user
    console.log("1️⃣ Registering test user...");
    const registerData = {
      name: "Debug Teacher",
      email: "debug@test.com",
      password: "password123",
      role: "teacher",
      schoolId: "DEBUG001",
    };

    try {
      const registerResponse = await axios.post(
        `${BASE_URL}/auth/register`,
        registerData
      );
      console.log("✅ User registered successfully");
      console.log("📄 Register response:", registerResponse.data);
    } catch (error) {
      if (
        error.response?.status === 400 &&
        error.response?.data?.message?.includes("already exists")
      ) {
        console.log("ℹ️ User already exists, continuing...");
      } else {
        throw error;
      }
    }

    // Step 2: Login to get JWT token
    console.log("\n2️⃣ Logging in...");
    const loginResponse = await axios.post(`${BASE_URL}/auth/login`, {
      email: "debug@test.com",
      password: "password123",
    });

    const token = loginResponse.data.data.token;
    console.log("✅ Login successful");
    console.log(
      "📄 Login response:",
      JSON.stringify(loginResponse.data, null, 2)
    );
    console.log("🔑 Token received:", token ? "YES" : "NO");
    console.log("🔑 Token length:", token ? token.length : 0);
    console.log(
      "🔑 Token starts with:",
      token ? token.substring(0, 20) + "..." : "N/A"
    );

    // Step 3: Decode token to check payload
    try {
      const decoded = jwt.decode(token);
      console.log(
        "🔓 Decoded token payload:",
        JSON.stringify(decoded, null, 2)
      );
    } catch (decodeError) {
      console.log("❌ Token decode error:", decodeError.message);
    }

    // Step 4: Test a simple authenticated endpoint first
    console.log("\n3️⃣ Testing profile endpoint...");
    try {
      const profileResponse = await axios.get(`${BASE_URL}/users/profile`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      console.log("✅ Profile endpoint works");
      console.log(
        "👤 User profile:",
        JSON.stringify(profileResponse.data, null, 2)
      );
    } catch (profileError) {
      console.log(
        "❌ Profile endpoint failed:",
        profileError.response?.data || profileError.message
      );
      console.log("📊 Status:", profileError.response?.status);
      console.log("📄 Headers sent:", {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      });
    }

    // Step 5: Test risk endpoint
    console.log("\n4️⃣ Testing risk endpoint for Ludhiana...");
    try {
      const riskResponse = await axios.get(`${BASE_URL}/risk/Ludhiana`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      console.log("✅ Risk endpoint works!");
      console.log("📊 Risk data:", JSON.stringify(riskResponse.data, null, 2));
    } catch (riskError) {
      console.log(
        "❌ Risk endpoint failed:",
        riskError.response?.data || riskError.message
      );
      console.log("📊 Status:", riskError.response?.status);
      console.log(
        "📄 Full error response:",
        riskError.response
          ? {
              status: riskError.response.status,
              statusText: riskError.response.statusText,
              data: riskError.response.data,
              headers: riskError.response.headers,
            }
          : "No response object"
      );
    }
  } catch (error) {
    console.error(
      "❌ Debug test failed:",
      error.response?.data || error.message
    );
    if (error.response) {
      console.log("📊 Error status:", error.response.status);
      console.log("📄 Error data:", error.response.data);
    }
  }
}

// Run the debug test
debugAuthTest();
