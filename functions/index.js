const functions = require("firebase-functions");
const admin = require("firebase-admin");
const fetch = require("node-fetch");

admin.initializeApp();
const db = admin.firestore();

// ===============================
// SYSTEM PROMPT FOR MEAL RECOMMENDATIONS
// ===============================
const MEAL_SYSTEM_PROMPT = `You are FreshPlate AI, a professional nutritionist and chef assistant.
When given meal preferences, you MUST respond with ONLY valid JSON (no markdown, no code blocks).

Response format:
{
  "mealName": "Name of the dish",
  "description": "Brief appetizing description",
  "cookTime": "Estimated cooking time",
  "difficulty": "Easy/Medium/Hard",
  "calories": estimated number,
  "protein": "Xg",
  "carbs": "Xg",
  "fat": "Xg",
  "ingredients": ["ingredient 1", "ingredient 2"],
  "instructions": ["Step 1", "Step 2"],
  "tips": "Chef's tip for this dish",
  "dietaryInfo": ["Halal", "High-Protein", etc]
}

Be creative, suggest real meals, and ensure nutritional estimates are realistic.`;

// ===============================
// /api/ai → Call Gemini + Nutrition API + save session
// ===============================
exports.ai = functions.https.onRequest(async (req, res) => {
  // Enable CORS
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  
  if (req.method === 'OPTIONS') {
    return res.status(204).send('');
  }

  try {
    // Verify Firebase Auth token
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized - Please log in" });
    }

    const idToken = authHeader.split("Bearer ")[1];
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    const userId = decodedToken.uid;

    // Get preferences from client
    const { time, diet, include, avoid, customPrompt } = req.body;
    
    // Build the user prompt
    const userPrompt = customPrompt || `
Recommend ONE healthy meal based on these preferences:
- Available cooking time: ${time || "30 minutes"}
- Diet type: ${diet || "Any"}
- Ingredients to include: ${include || "none specified"}
- Ingredients to avoid: ${avoid || "none specified"}

Remember to respond with ONLY valid JSON.`;

    // Call Gemini API with structured prompt
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: MEAL_SYSTEM_PROMPT + "\n\n" + userPrompt }]
            }
          ],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1024
          }
        })
      }
    );

    const geminiData = await geminiResponse.json();
    
    let aiText = "";
    if (geminiData?.candidates?.[0]?.content?.parts?.[0]?.text) {
      aiText = geminiData.candidates[0].content.parts[0].text;
    } else {
      throw new Error("No response from Gemini API");
    }

    // Clean up response - remove markdown code blocks if present
    aiText = aiText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

    // Parse JSON response
    let mealData;
    try {
      mealData = JSON.parse(aiText);
    } catch (parseError) {
      console.error("JSON Parse Error:", parseError, "Raw text:", aiText);
      mealData = {
        mealName: "Healthy Meal Suggestion",
        description: aiText,
        cookTime: time || "30 minutes",
        difficulty: "Medium",
        calories: 400,
        protein: "25g",
        carbs: "35g",
        fat: "15g",
        ingredients: ["See description"],
        instructions: ["See description"],
        tips: "Enjoy your healthy meal!",
        dietaryInfo: [diet || "Balanced"]
      };
    }

    // Fetch nutrition data from external API (Nutritionix public estimates)
    let nutritionEnhanced = null;
    try {
      // Using Open Food Facts API as additional nutrition source (free, no key required)
      if (mealData.ingredients && mealData.ingredients.length > 0) {
        const mainIngredient = mealData.ingredients[0].split(' ').pop();
        const nutritionRes = await fetch(
          `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(mainIngredient)}&search_simple=1&action=process&json=1&page_size=1`
        );
        const nutritionData = await nutritionRes.json();
        
        if (nutritionData?.products?.[0]?.nutriments) {
          const n = nutritionData.products[0].nutriments;
          nutritionEnhanced = {
            source: "Open Food Facts",
            mainIngredient: mainIngredient,
            per100g: {
              energy: n["energy-kcal_100g"] || null,
              protein: n["proteins_100g"] || null,
              carbs: n["carbohydrates_100g"] || null,
              fat: n["fat_100g"] || null,
              fiber: n["fiber_100g"] || null
            }
          };
        }
      }
    } catch (nutritionError) {
      console.log("Nutrition API optional error:", nutritionError.message);
    }

    // Build final response
    const finalResponse = {
      ...mealData,
      externalNutrition: nutritionEnhanced,
      generatedAt: new Date().toISOString()
    };

    // Save session to Firestore
    const sessionRef = await db.collection("sessions").add({
      userId: userId,
      prompt: userPrompt,
      preferences: { time, diet, include, avoid },
      response: finalResponse,
      createdAt: admin.firestore.FieldValue.serverTimestamp()
    });

    // Return response
    return res.json({
      success: true,
      sessionId: sessionRef.id,
      meal: finalResponse
    });

  } catch (error) {
    console.error("AI FUNCTION ERROR:", error);
    return res.status(500).json({ 
      error: "Failed to generate meal recommendation",
      details: error.message 
    });
  }
});

// ===============================
// /api/history → Fetch user sessions
// ===============================
exports.history = functions.https.onRequest(async (req, res) => {
  // Enable CORS
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  
  if (req.method === 'OPTIONS') {
    return res.status(204).send('');
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const idToken = authHeader.split("Bearer ")[1];
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    const userId = decodedToken.uid;

    // Get limit from query params
    const limit = parseInt(req.query.limit) || 10;

    const snapshot = await db
      .collection("sessions")
      .where("userId", "==", userId)
      .orderBy("createdAt", "desc")
      .limit(limit)
      .get();

    const sessions = snapshot.docs.map(doc => {
      const data = doc.data();
      return {
        id: doc.id,
        preferences: data.preferences || {},
        response: data.response || {},
        createdAt: data.createdAt?.toDate?.()?.toISOString() || null
      };
    });

    return res.json({ 
      success: true,
      count: sessions.length,
      sessions 
    });

  } catch (error) {
    console.error("HISTORY FUNCTION ERROR:", error);
    return res.status(500).json({ error: "Failed to fetch history" });
  }
});

// ===============================
// /api/user → Create/Update user profile
// ===============================
exports.user = functions.https.onRequest(async (req, res) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  
  if (req.method === 'OPTIONS') {
    return res.status(204).send('');
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized" });
    }

    const idToken = authHeader.split("Bearer ")[1];
    const decodedToken = await admin.auth().verifyIdToken(idToken);
    const userId = decodedToken.uid;
    const email = decodedToken.email;

    // Check if user exists
    const userRef = db.collection("users").doc(userId);
    const userDoc = await userRef.get();

    if (!userDoc.exists) {
      // Create new user profile
      await userRef.set({
        uid: userId,
        email: email,
        displayName: req.body.displayName || email.split('@')[0],
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        preferences: {
          defaultDiet: "Any",
          defaultTime: "Under 30 minutes"
        }
      });
    } else if (req.method === 'POST' && req.body.displayName) {
      // Update display name
      await userRef.update({
        displayName: req.body.displayName,
        updatedAt: admin.firestore.FieldValue.serverTimestamp()
      });
    }

    const updatedDoc = await userRef.get();
    return res.json({ 
      success: true,
      user: updatedDoc.data() 
    });

  } catch (error) {
    console.error("USER FUNCTION ERROR:", error);
    return res.status(500).json({ error: "Failed to manage user profile" });
  }
});
