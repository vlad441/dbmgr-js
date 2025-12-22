const rl = require("readline").createInterface({input: process.stdin}); let DBMgr = require("../dbmgr.js");
rl.prompt(); rl.on("line", (input) => { oninput(input); });
//let uri = "mongodb://"+dbparams.host+":"+dbparams.port;

let dbconn = { host: "127.0.0.1",	port: 27017,
	dbname: "testdb",	login: "", pass: "", token: "", };
let db={},coll={},collection={},mgr={}; let initengine="ram"; CLIparse();
let dbmgr = DBMgr(initengine, dbconn); //dbmgr.startServer(46069,"::",{tls:false});
//let dbmgr = DBMgr("rpc-client", {host: "127.0.0.1", port: 46069,tls:false});
//let dbmgr = DBMgr("cluster", dbconn);
console.log("dbmgr Shell CLI. Engine:", dbmgr.engine);

async function Connect(){ mgr=dbmgr, db=dbmgr;
	console.log("["+dbmgr.engine+"] Подключение по uri:", dbmgr.settings.uri);
	try{await dbmgr.connect();}catch(err){ console.log("Connect Error: ", err.message); process.exit(); }
	console.log("Connected."); if(dbmgr.dbclient){ db = dbmgr.dbclient.db(dbparams.dbname); }
}; if(dbconn.host){ Connect(); }

// =================== CLI commands ===================
function oninput(msg){ let rcmd=msg.split(" ");
	if(rcmd[0]==="help"){ console.log("CLI interface interactions:\nVariant 1: <direct method call> (Example: dbmgr.listCollections(), etc)\nVariant 2: Static CLI commands:");
		console.log(" show ... - show info\n use - select db\n cls/clear - clear console\n exit - exit from console\n"); return; }
	else if(rcmd[0]==="cls"||rcmd[0]==="clear"){ console.clear(); console.log("dbmgr Shell CLI. Engine:", dbmgr.engine); return; }
	else if(rcmd[0]==="exit"){ process.exit(0); return; }
	else if(rcmd[0]==="show"){ if(!rcmd[1]){ console.log("Avalible variants: \n show dbs\n show db\n show collections(colls/tables/tbls)"
		+"\n show users\n show engine\n show dbsize\n show collsize(tblsize)\n"); }
		switch(rcmd[1]){
			case "dbs": { dbmgr.listDatabases().then(function(resp){ console.log("> ", resp); }); break; }
			case "db": { console.log(" current db: \""+dbmgr.connection.dbname+"\""); break; }
			case "collections": case "colls": case "tables": case "tbls": { dbmgr.listCollections().then(function(resp){ console.log("> ", resp); }); break; }
			case "users": { dbmgr.users.list().then(function(resp){ console.log("> ", resp); }); break; }
			case "roles": { dbmgr.users.getRoles().then(function(resp){ console.log("> ", resp); }); break; }
			case "engine": { console.log("> ", dbmgr.engine); break; }
			case "dbsize": { console.log("> ", dbmgr.engine); break; }
			case "collsize": case "tblsize": { console.log("> ", dbmgr.engine); break; }
		} }
	else if(rcmd[0]==="use"){ dbmgr.connection.dbname = rcmd[1]; console.log(" selected db \""+rcmd[1]+"\""); return; }
	else{ evalfunc(msg).then(function(result){ console.log("> ", result); }); } }

// =================== console argv ===================
function CLIparse(){ for(let i=2;i<process.argv.length;i++){ switch(process.argv[i]){
  	case "--help": { console.log("Syntax: node dbmgrShell.js\nArgs:\n"
			+" --engine(--e) <engine>\n --host(--h) <host>\n --port(--p) <port>\n --login <login>\n --password(--pass) <pass>\n --tls <true/false/1/0>"); process.exit(0); }
		case "--engine": case "--e":{ initengine=process.argv[i+1]; break; }
		case "--host": case "--h": { dbconn.host=process.argv[i+1]; break; }
		case "--port": case "--p": { dbconn.port=Number(process.argv[i+1]); break; }
		case "--login": { dbconn.login=Number(process.argv[i+1]); break; }
		case "--password": case "--pass": { dbconn.pass=Number(process.argv[i+1]); break; }
	  case "--tls": { let istls=process.argv[i+1]; 	if(istls==="true"||istls==="1"){ dbconn.tls=true; }else{ dbconn.tls=false; } break; } } } }
// =========================================

async function evalfunc(code){ let result = ""; try{ result = await eval(code); }catch(err){ result = err; } return result; }

async function UsersInfo(dbname)
{ let resp; try{ if(dbname===undefined){ resp = await dbclient.db().admin().command({usersInfo: 1 }); }else{  resp = await dbclient.db(dbname).command({usersInfo: 1 }); } }
	catch(err){ console.log("Ошибка выполнения UsersInfo:", err.message); }
	for(let key in resp.users){ console.log(key, "| "+resp.users[key].user+" (db:"+resp.users[key].db+") | roles:", resp.users[key].roles); } }

async function WriteTest(){ await dbmgr.createCollection("crashtest");
	let tasks=[]; let time1 = new Date().getTime(); for(let i=0;i<10000;i++){ tasks.push(dbmgr.collection("crashtest").insertOne({_id:i, tmp1: "sdsdsdsccccccccssdsdsdsdreddfdfdf", tmp2: { tempest: "tempest", t2:"Суперприставка Т2, покупайте."}})); }
	let resp = await Promise.all(tasks); console.log("Время: ", new Date().getTime()-time1); }

async function DBSize(collectionName="", mgr=dbmgr)
{ let stats = await mgr.stats(collectionName), value=stats.dataSize||stats.size, valut="Mb", txt="Размер базеечки:";
	if(value<1024){ valut="Bytes"; }else if(value<1048576){ value=Number((value/1024).toFixed(3)); valut="Kb"; }
	else{ value=BytesToMb(value); } if(collectionName){ txt="Размер коллекции \""+collectionName+"\":"; } console.log(txt, value, valut); }

function TimeToMs(time){ return Number((time).toFixed(3)); }
function BytesToMb(bytes){ return Number((bytes/1024/1024).toFixed(3)); }
