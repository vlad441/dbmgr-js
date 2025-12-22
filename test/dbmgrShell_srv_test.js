const rl = require("readline").createInterface({input: process.stdin}); let DBMgr = require("../dbmgr.js");
rl.prompt(); rl.on("line", (input) => { oninput(input); });

let dbconn =
{ host: "",
	port: 27017,
	dbname: "testdb",
	login: "",
	pass: "",
	token: "", };
let db={},collect={},collection={},mgr={};
let dbmgr = DBMgr(); dbmgr.startServer(46069,"::",{tls:false});
//let dbmgr = DBMgr("rpc-client", {host: "127.0.0.1", port: 46069,tls:false});
//let dbmgr = DBMgr("cluster", dbconn);
console.log("dbmgr Shell. Engine:", dbmgr.engine);

async function Connect(){ mgr=dbmgr, db=dbmgr;
	console.log("["+dbmgr.engine+"] Подключение по uri:", dbmgr.settings.uri);
	try{await dbmgr.connect();}catch(err){ console.log("Connect Error: ", err.message); process.exit(); }
	console.log("Connected."); if(dbmgr.dbclient){ db = dbmgr.dbclient.db(dbparams.dbname); }
}; if(dbconn.host){ Connect(); }

async function oninput(msg){ evalfunc(msg).then(function(result){ console.log("> ", result); }); }

async function evalfunc(code){ let result = ""; try{ result = await eval(code); }catch(err){ result = err; } return result; }

async function UsersInfo(dbname)
{ let resp; try{ if(dbname===undefined){ resp = await dbclient.db().admin().command({usersInfo: 1 }); }else{  resp = await dbclient.db(dbname).command({usersInfo: 1 }); } }
	catch(err){ console.log("Ошибка выполнения UsersInfo:", err.message); }
	for(let key in resp.users){ console.log(key, "| "+resp.users[key].user+" (db:"+resp.users[key].db+") | roles:", resp.users[key].roles); } }

async function WriteTest()
{ 	let tasks=[]; let time1 = new Date().getTime(); for(let i=0;i<10000;i++){ tasks.push(dbmgr.collection("crashtest").insertOne({_id:i, data:ObjectId().toString(), tmp1: "sdsdsdsccccccccssdsdsdsdreddfdfdf", tmp2: { tempest: "tempest", t2:"Суперприставка Т2, покупайте."}})); }
	let resp = await Promise.all(tasks); console.log("Время: ", new Date().getTime()-time1); }

async function DBSize(collectionName="", mgr=dbmgr)
{ let stats = await mgr.stats(collectionName), value=0, valut="Mb", txt="Размер базеечки:";
	if(stats.dataSize<1024){ value=stats.dataSize; valut="Bytes"; }
	else if(stats.dataSize<1048576){ value=Number((stats.dataSize/1024).toFixed(3)); valut="Kb"; }
	else{ value=BytesToMb(stats.dataSize); } if(collectionName){ txt="Размер табличечки \""+collectionName+"\":"; }
	console.log(txt, BytesToMb(stats.dataSize), valut); }

function TimeToMs(time){ return Number((time).toFixed(3)); }
function BytesToMb(bytes){ return Number((bytes/1024/1024).toFixed(3)); }
