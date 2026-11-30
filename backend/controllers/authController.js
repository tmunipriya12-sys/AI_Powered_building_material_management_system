const db=require("../config/db");
const bcrypt=require("bcrypt");

exports.login=(req,res)=>{

const{

email,

password,

role

}=req.body;

let table="";

if(role==="admin"){

table="admins";

}

else if(role==="customer"){

table="customers";

}

else{

table="employees";

}

const sql=`SELECT * FROM ${table} WHERE email=?`;

db.query(sql,[email],(err,result)=>{

if(err){

return res.status(500).json({

message:"Database Error"

});

}

if(result.length===0){

return res.status(401).json({

message:"Invalid Email"

});

}

if(role==="customer"){

bcrypt.compare(password,result[0].password,(err,isMatch)=>{

if(err){

return res.status(500).json({

message:"Server Error"

});

}

if(!isMatch){

return res.status(401).json({

message:"Invalid Password"

});

}

res.json({

message:"Login Success",

user:result[0]

});

});

}

else{

if(result[0].password!==password){

return res.status(401).json({

message:"Invalid Password"

});

}

res.json({

message:"Login Success",

user:result[0]

});

}

});

}

exports.registerCustomer = (req, res) => {
  const { customer_name, email, password, phone, city } = req.body;

  if (!customer_name || !email || !password || !phone || !city) {
    return res.status(400).json({ message: "All fields are required" });
  }

  const phonePattern = /^[0-9]{10}$/;
  if (!phonePattern.test(phone)) {
    return res.status(400).json({ message: "Enter a valid 10-digit phone number" });
  }

  // Check email
  db.query("SELECT customer_id FROM customers WHERE email = ?", [email], (err, result) => {
    if (err) return res.status(500).json({ message: "Database Error" });
    if (result.length > 0) return res.status(409).json({ message: "Email already registered" });

    // Query smallest available gap ID
    const findIdSql = `
      SELECT COALESCE(
        (SELECT 1 FROM DUAL WHERE NOT EXISTS (SELECT 1 FROM customers WHERE customer_id = 1)),
        (SELECT MIN(t1.customer_id + 1)
         FROM customers t1
         LEFT JOIN customers t2 ON t1.customer_id + 1 = t2.customer_id
         WHERE t2.customer_id IS NULL)
      ) AS next_id
    `;

    db.query(findIdSql, (err, idResult) => {
      if (err) return res.status(500).json({ message: "Database Error" });

      const nextId = idResult[0].next_id || 1;
      const insertSql = `
        INSERT INTO customers (customer_id, customer_name, email, password, phone, location, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'Active', NOW())
      `;

      db.query(insertSql, [nextId, customer_name, email, password, phone, city], (err) => {
        if (err) return res.status(500).json({ message: "Database Error: " + err.message });

        res.status(201).json({
          message: "Registration Successful",
          customer_id: nextId
        });
      });
    });
  });
};