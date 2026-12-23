const rl = require("readline").createInterface({input: process.stdin}); let DBMgr = require("../dbmgr.js");
rl.prompt(); rl.on("line", (input) => { onInput(input); }); const performance = require("perf_hooks").performance;
//let uri = "mongodb://"+dbparams.host+":"+dbparams.port;

let dbconn = { host: "127.0.0.1", port: 27017, dbname: "", login: "", pass: "", token: "", };
let db={},collection={},coll=null,mgr={}; let initengine="ram"; CLIparse();
let dbmgr = DBMgr.Create(initengine, dbconn); //dbmgr.startServer(46069,"::",{tls:false});
//let dbmgr = DBMgr("rpc-client", {host: "127.0.0.1", port: 46069,tls:false});
//let dbmgr = DBMgr("cluster", dbconn);
console.log("dbmgr Shell CLI. Engine:", dbmgr.engine);

async function Connect(){ mgr=dbmgr, db=dbmgr; let uri=dbmgr.settings.uri;
	if(uri){ console.log("["+dbmgr.engine+"] Connection with uri:", uri); }else{ console.log("["+dbmgr.engine+"] Connection..."); }
	try{await dbmgr.connect();}catch(err){ console.log("Connect Error:", err); process.exit(); }
	console.log("["+dbmgr.engine+"] == Connected."); if(dbmgr.dbclient){ db = dbmgr.dbclient.db(dbparams.dbname); }
}; if(dbconn.host){ Connect(); }

// =================== CLI commands ===================
function onInput(msg){ let rcmd=msg.split(" ");
	if(rcmd[0]==="help"){ console.log("CLI interface interactions:\nVariant 1: <direct method call> (Example: dbmgr.listCollections(), coll.find(), etc)\nVariant 2: Static CLI commands:");
		console.log(" show ... - show info\n set ... - set values\n use - select db\n usecoll(usetbl) - select collection"+
		"\n cls/clear - clear console\n sql <query> - use sql\n sqlq <query> - sql query in collection"+
		"\n sqlf <conditions> - sql WHERE query in collection\n exit - exit from console\n"); return; }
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
			case "engine": { console.log("- Engine:", dbmgr.engine); break; }
			case "dbsize": { DBSize(); break; }
			case "dbsize_dbg": { DBSize_dbg(); break; }
			case "collsize": case "tblsize": { DBSize(rcmd[2]); break; }
		} }
	else if(rcmd[0]==="set"){ if(!rcmd[1]){ console.log("Avalible variants: \n set db\n set collection(coll/table/tbl)"); }
		switch(rcmd[1]){
			case "db": { dbmgr.connection.dbname = rcmd[2]; console.log(" set db: \""+dbmgr.connection.dbname+"\""); break; }
			case "collection": case "coll": case "table": case "tbl": { coll=db.collection(rcmd[2]); collection=coll;
				console.log("  using collection: \""+rcmd[2]+"\". You can use \"coll\" object to working with collection."); break; }
		} }
	else if(rcmd[0]==="use"){ dbmgr.connection.dbname = rcmd[1]; console.log(" selected db \""+rcmd[1]+"\""); return; }
	else if(rcmd[0]==="usecoll"||rcmd[0]==="usetbl"){ coll=db.collection(rcmd[1]); collection=coll;
		console.log("  using collection: \""+rcmd[1]+"\". You can use \"coll\" object to working with collection."); return; }
	else if(rcmd[0]==="sql"){ dbmgr.sql(rcmd.slice(1).join(" ")).then(function(resp){ console.log("> ", resp); }); return; }
	else if(rcmd[0]==="sqlq"){ if(!coll){ console.error("Collection not set. Use \"set coll <name>\" to set using collection"); return; }
		coll.sqlQuery(rcmd.slice(1).join(" ")).then(function(resp){ console.log("> ", resp); }); return; }
	else if(rcmd[0]==="sqlf"){ if(!coll){ console.error("Collection not set. Use \"set coll <name>\" to set using collection"); return; }
		coll.sqlFind(rcmd.slice(1).join(" ")).then(function(resp){ console.log("> ", resp); }); return; }
	else{ evalfunc(msg).then(function(result){ console.log("> ", result); }); } }

// =================== console argv ===================
function CLIparse(){ for(let i=2;i<process.argv.length;i++){ switch(process.argv[i]){
  	case "--help": { console.log("Syntax: node dbmgrShell.js\nArgs:\n"
			+" --engine(-e) <engine>\n --host(-h) <host>\n --port <port>\n --user(-u) <login>\n --password(-p) <pass>\n --tls <true/false/1/0>"); process.exit(0); }
	case "--engine": case "-e": { initengine=process.argv[i+1]; break; }
	case "--host": case "-h": { dbconn.host=process.argv[i+1]; break; }
	case "--port": { dbconn.port=Number(process.argv[i+1]); break; }
	case "--user": case "-u": { dbconn.login=process.argv[i+1]; break; }
	case "--password": case "-p": { let p=process.argv[i+1]; if(p[0]=="\""&&p.endsWith("\"")) p=p.slice(1,-1); dbconn.pass=p; break; }
	case "--db": { let s=process.argv[i+1]; if(s[0]=="\""&&s.endsWith("\"")) s=s.slice(1,-1); dbconn.dbname=s; break; }
	case "--tls": { let istls=process.argv[i+1]; 	dbconn.tls=(istls==="true"||istls==="1")?true:false; break; } } } }
// =========================================

async function evalfunc(code){ let result = ""; try{ result = await eval(code); }catch(err){ result = err; } return result; }

async function UsersInfo(dbname)
{ let resp; try{ if(dbname===undefined){ resp = await dbclient.db().admin().command({usersInfo: 1 }); }else{  resp = await dbclient.db(dbname).command({usersInfo: 1 }); } }
	catch(err){ console.log("Ошибка выполнения UsersInfo:", err.message); }
	for(let key in resp.users){ console.log(key, "| "+resp.users[key].user+" (db:"+resp.users[key].db+") | roles:", resp.users[key].roles); } }

async function WriteTest(cnt=10000){ await dbmgr.createCollection("crashtest");
	let tasks=[]; let time1 = new Date().getTime(); for(let i=0;i<cnt;i++){ tasks.push(dbmgr.collection("crashtest").insertOne({id:i, tmp1: "sdsdsdsccccccccssdsdsdsdreddfdfdf", tmp2: { tempest: "tempest", t2:"Суперприставка Т2, покупайте."}})); }
	let resp = await Promise.all(tasks); console.log("Time:", new Date().getTime()-time1, "ms"); }

async function DBSize(collectionName="", mgr=dbmgr){ let time1=performance.now(); 
	let stats = await mgr.stats(collectionName), value=stats.dataSize||stats.size||0, valut="Mb", txt="Размер базеечки:";
	if(collectionName){ txt="Размер коллекции \""+collectionName+"\":"; }
	let b = BytesFormat(value); console.log(txt, b.val, b.txt, "(Calc Time:", TimeToMs(performance.now()-time1), "ms)"); }
	
let myCBOR = require("../lib/myCBOR.js");
function _CalcSizeJSON(doc){ return Buffer.from(JSON.stringify(doc), "utf8").length; }
function _CalcSizeCBOR(doc){ return myCBOR.serialize(doc).length; }
	
function DBSize_fnCalc(fnCalc, fnName="", mgr=dbmgr){ let time1=performance.now(); let dbsz=0;
	for(let name in mgr.collections){ dbsz+=fnCalc(mgr.collections[name]); } let txt="Размер базеечки ("+fnName+"):";
	let b = BytesFormat(dbsz); console.log(txt, b.val, b.txt, "(Calc Time:", TimeToMs(performance.now()-time1), "ms)"); }
	
async function DBSize_dbg(){ await DBSize(); DBSize_fnCalc(_CalcSizeJSON, "JSON"); DBSize_fnCalc(_CalcSizeCBOR, "CBOR"); }

function TimeToMs(time){ return Number((time).toFixed(3)); }
function BytesToKb(bytes=-1){ return Number((bytes/1024).toFixed(3)); }
function BytesToMb(bytes=-1){ return Number((bytes/1048576).toFixed(3)); }
function BytesToGb(bytes=-1){ return Number((bytes/1073741824).toFixed(3)); }
function BytesToStr(bytes=-1, cnt=2){
	if(bytes<1024) return String(bytes)+" B";
	if(bytes<1048576) return (bytes/1024).toFixed(cnt)+" Kb";
	if(bytes<1073741824) return (bytes/1048576).toFixed(cnt)+" Mb";
	if(bytes<1099511627776) return (bytes/1073741824).toFixed(cnt)+" Gb";
	return (bytes/1099511627776).toFixed(cnt)+" Tb"; }

function NumbFixed(val=0, cnt=2){ return Number((val).toFixed(cnt)); }
function BytesFormat(bytes=-1, cnt=2){
	if(bytes<1024) return { val: NumbFixed(bytes, cnt), txt:"B" };
	if(bytes<1048576) return { val: NumbFixed(bytes/1024, cnt), txt:"Kb" };
	if(bytes<1073741824) return { val: NumbFixed(bytes/1048576, cnt), txt:"Mb" };
	if(bytes<1099511627776) return { val: NumbFixed(bytes/1073741824, cnt), txt:"Gb" };
	return { val: NumbFixed(bytes/1099511627776, cnt), txt:"Tb" }; }
function BytesLog(descr="", bytes=-1, cnt=2){ let b=BytesFormat(bytes, cnt); console.log(descr, b.val, b.txt); }
	
process.on('unhandledRejection', function(reason, promise){ // обработка ошибок промисов
	console.error('[Promise] UnhandledRejection at:', promise); });
	
process.on('uncaughtException', function(err, origin){ // обработка JS исключений
	console.error('[Error] UncaughtException at:', err); 
	console.error(' - Origin:', origin); });