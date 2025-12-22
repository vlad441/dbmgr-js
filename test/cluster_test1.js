const performance = require("perf_hooks").performance; let DBMgr = require("../dbmgr.js");

//let mongo_conn = require("../../test/auth_testdata.confg.js");
//let mongo_conn = { host: "194.54.83.206", port: 52345, dbname: "testdb", login: "", pass: "Mama1961", tls: true }
//dbmgr = DBMgr("mongodb", mongo_conn);

//example();
//dbmgr = DBMgr();
dbmgr = DBMgr("cluster", {host:"127.0.0.1",port:13211});
dbmgr.setBind("127.0.0.1", 13211);
//example_ram();
example2();

async function example(){ console.log("============ Engine:", dbmgr.engine); let time1=performance.now();
	let resp = await dbmgr.connect(); console.log(TimeToMs(performance.now()-time1), "connect:", resp); time1=performance.now();
	resp = await dbmgr.listDatabases(); console.log(TimeToMs(performance.now()-time1), "listDatabases:", resp); time1=performance.now();
	resp = await dbmgr.listCollections(); console.log(TimeToMs(performance.now()-time1), "listCollections:", resp); time1=performance.now();
	resp = await dbmgr.createCollection("tabletest"); console.log(TimeToMs(performance.now()-time1), "createCollection:", resp); time1=performance.now();
	dbmgr.setCollectionOpts("tabletest", {autoincrement:true});
	resp = await dbmgr.insert("tabletest", {value: "hui", values:{subvalue:13}}); console.log(TimeToMs(performance.now()-time1), "insert:", resp); time1=performance.now();
	let collection = dbmgr.collection("tabletest"); time1=performance.now();
	resp = await collection.find({}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "find:", resp); time1=performance.now();
	resp = await collection.insert({value: "thevalue", values:{subvalue:13}}); console.log(TimeToMs(performance.now()-time1), "insert:", resp); time1=performance.now();
	resp = await collection.find({"values.subvalue":{$gt:30}}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "find:", resp); time1=performance.now();
	resp = await collection.find({value:{$regex:"the"}}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "find:", resp); time1=performance.now();
	resp = await collection.deleteMany({value:{$regex:"the"}}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "deleteMany:", resp); time1=performance.now();
	//resp = await dbmgr.dropCollection("test1"); console.log(TimeToMs(performance.now()-time1), "dropCollection:", resp);
	//resp = await dbmgr.close(); console.log(TimeToMs(performance.now()-time1), "disconnected:", resp);
}

async function example_ram(){ console.log("============ Engine:", dbmgr.engine); let time1=performance.now();
	let resp = await dbmgr.connect(); console.log(TimeToMs(performance.now()-time1), "connect:", resp); time1=performance.now();
	resp = await dbmgr.listDatabases(); console.log(TimeToMs(performance.now()-time1), "listDatabases:", resp); time1=performance.now();
	resp = await dbmgr.createCollection("tabletest"); console.log(TimeToMs(performance.now()-time1), "createCollection:", resp); time1=performance.now();
	dbmgr.setCollectionOpts("tabletest", {autoincrement:true});
	let docs=[]; for(let i=0;i<1000000;i++){ docs[i]=JSON.parse("{\"_id\":"+i+", \"vasso\":\"jhsuihdiahsihda_tests_expects_megamore\", \"numb\":"+String(i*4)+"}") }
	resp = await dbmgr.insertMany("tabletest", docs); console.log(TimeToMs(performance.now()-time1), "insertMany:", resp); time1=performance.now();
	let collection = dbmgr.collection("tabletest"); time1=performance.now();
	resp = await collection.find({"$and":[{ _id:{$lte:1100, $gte:1099}},{ numb:4400}]}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "find_q:", resp); time1=performance.now();
	resp = await collection.find({_id:999998}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "find_id:", resp); time1=performance.now();
	resp = await collection.update({_id:999998}, {$set:{vasyanich:"trololo", "pidoras.huev":"na_nahui"}}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "update:", resp); time1=performance.now();
	resp = await collection.updateMany({}, {$set:{vasyanich22:"trololo", "pidoras.kivski.nahui":"na_nahui"}}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "update:", resp); time1=performance.now();
	resp = await collection.find({_id:999998}); time1=performance.now(); console.log(TimeToMs(performance.now()-time1), "find_id:", resp); time1=performance.now();
	//resp = await dbmgr.dropCollection("test1"); console.log(TimeToMs(performance.now()-time1), "dropCollection:", resp);
	//resp = await dbmgr.close(); console.log(TimeToMs(performance.now()-time1), "disconnected:", resp);
}

async function example2(){ console.log("============ Engine:", dbmgr.engine); let time1=performance.now();
	let resp = await dbmgr.connect(); console.log(TimeToMs(performance.now()-time1), "connect:", resp); time1=performance.now();
	resp = await dbmgr.listDatabases(); console.log(TimeToMs(performance.now()-time1), "listDatabases:", resp); time1=performance.now();
	resp = await dbmgr.createCollection("tabletest"); console.log(TimeToMs(performance.now()-time1), "createCollection:", resp); time1=performance.now();
	dbmgr.setCollectionOpts("tabletest", {autoincrement:true});
}

function TimeToMs(time){ return Number((time).toFixed(3)); }
