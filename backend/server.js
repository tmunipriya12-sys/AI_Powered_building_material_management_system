const express=require("express");
const cors=require("cors");
const dotenv=require("dotenv");

dotenv.config();

const app=express();

app.use(cors());

app.use(express.json());

const authRoutes=require("./routes/authRoutes");

app.use("/api/auth",authRoutes);

app.listen(process.env.PORT,()=>{

console.log("Server Running");

});