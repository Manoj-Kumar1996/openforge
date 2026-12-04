const express = require('express');
const app = express();
app.get('/api/health',(req,res)=>res.json({status:'Ok'}));
app.listen(4000,()=>console.log('API ready'));