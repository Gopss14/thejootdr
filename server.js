// import express from "express";
// import mongoose from "mongoose";
// import cors from "cors";
// import path from "path";
// import { fileURLToPath } from "url";

// const app = express();
// const PORT = 3000;

// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

// // Middleware
// app.use(cors());
// app.use(express.json());
// app.use(express.static(path.join(__dirname, "public")));

// // ✅ Connect to MongoDB
// mongoose.connect("mongodb://127.0.0.1:27017/thejo", {
//   useNewUrlParser: true,
//   useUnifiedTopology: true,
// });

// const db = mongoose.connection;
// db.on("error", console.error.bind(console, "❌ MongoDB connection error:"));
// db.once("open", () => console.log("✅ MongoDB connected"));

// // ✅ Schema for OTDR Events (distance vs loss)
// const eventSchema = new mongoose.Schema({
//   distance: Number, // in km
//   loss: Number,     // in dB
// });

// const OTDRData = mongoose.model("OTDRData", eventSchema);

// // 📌 API: Fetch all event data
// app.get("/api/events", async (req, res) => {
//   try {
//     const events = await OTDRData.find({});
//     res.json(events);
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: "Server error" });
//   }
// });

// // 📌 API: Insert sample event data
// app.post("/api/events", async (req, res) => {
//   try {
//     const event = new OTDRData(req.body);
//     await event.save();
//     res.json({ message: "Event inserted!" });
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: "Insert failed" });
//   }
// });

// // Start Server
// app.listen(PORT, () => {
//   console.log(`🚀 Server running at http://localhost:${PORT}`);
// });

import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";

const app = express();
const PORT = 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public"))); // serve frontend files

// ✅ Connect to MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/thejo", {
    useNewUrlParser: true,
    useUnifiedTopology: true,
});

const db = mongoose.connection;
db.on("error", console.error.bind(console, "❌ MongoDB connection error:"));
db.once("open", () => console.log("✅ MongoDB connected"));

// ✅ Schema for OTDR data
const eventSchema = new mongoose.Schema(
    {
        "Distance (km)": Number,
        "Loss (dB)": Number,
    },
    {
        collection: "thejo01",
    }
);

const OTDRData = mongoose.model("OTDRData", eventSchema, "otdr"); // specify collection name

// 📌 API: Fetch all OTDR data
app.get("/api/events", async (req, res) => {
    try {
        const events = await OTDRData.find({});
        // Map fields to expected names for frontend
        const mapped = events.map((e) => ({
            distance: e["Distance (km)"],
            loss: e["Loss (dB)"],
        }));
        res.json(mapped);
    } catch (err) {
        res.status(500).json({ error: "Server error" });
    }
});

// Start Server
app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
});