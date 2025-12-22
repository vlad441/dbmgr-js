const DBMgr = require("../dbmgr.js"); // Путь к вашему файлу dbmgr
const performance = require("perf_hooks").performance; const assert = require("assert");
let db_authdata = require("./auth_testdata.confg.js");

let engines=[{name: "ram", args:{}}];

async function DBMgrsTest(){ let dbmgrs=[]; for(let e of engines){ dbmgrs.push(DBMgr(e.name, e.args)); }	
	console.log("dbmgr engines IntegrationTest...");
    let mgrtests = [
        { method: "connect", args: [], expected: true },
        { method: "listDatabases" },
		{ method: "listCollections" },
        { method: "createCollection", args: ["newCollection"], expected: true, showargs:true },
        { method: "insertOne", args: ["newCollection", { key: "value" }], 
			expected: { insertedCount: 1, insertedId: 0, insertedIds: [0], ok: true } },
        { method: "find", args: ["newCollection", { key: "value" }], expected: [{ key: "value" }], showresp:true, showargs:true },
        { method: "dropCollection", args: ["newCollection"], expected: "Success" },
        { name: "Disconnect", method: "close", args: [], expected: true }
    ];
	await IntegrationTest(dbmgrs, mgrtests);
} DBMgrsTest();

async function IntegrationTest(dbmgrs, tests){ let multitest=engines.length>=1?true:false; let results={ok:[0,0], engines:{}};
	if(multitest){ for(let test of tests){ let result = await MultiTestMethod(dbmgrs, test); 
		for(let ename in result){if(!results.engines[ename]){ results.engines[ename]=[0,0]; }
			result[ename]?results.engines[ename][0]+=1:results.engines[ename][1]+=1; } } }
	else{ for(let test of tests){ let result = await testMethod(dbmgrs[0], test); result.ok?results.ok[0]+=1:results.ok[1]+=1;
		console.log(result.ok?"":"-!err-", Number(result.time.toFixed(3)), result.name+":", test.hideresp?"":result.resp, result.error?(" | Error: "+result.error):""); } }
		
	if(multitest){ console.log("\n----- Test Complete. Engines Results: -----");
		for(let ename in results.engines){ let earr=results.engines[ename]; console.log(ename+" -> ok:", earr[0],":",earr[1]); } 
	}else{ console.log("----- Test Complete. ok:", results.ok[0],":",results.ok[1], "-----"); } return true; }

async function MultiTestMethod(mgrs=[], test={}){ let results={};
	console.log("========",test.name||test.method+"("+(test.showargs?test.args:"")+")","========");
	for(let mgr of mgrs){ let result=await testMethod(mgr, test); results[mgr.engine]=result.ok;
		console.log(result.ok?"":"-!err-", Number(result.time.toFixed(3)), mgr.engine+":", test.hideresp?"":result.resp, result.error?("| Error: "+result.error):"");
	} return results; }

async function testMethod(mgr, test){ let result={},ok=false; if(!test.args){test.args=[];} let time=performance.now();
	try { let resp = await mgr[test.method](...test.args); time=performance.now()-time; 
		if("expected" in test){ assert.deepEqual(resp, test.expected); ok=true; }else{ ok="-"; }
		result={ name: test.name||test.method+"()", ok, time, resp };
	}catch (err){ result={ name: test.name||test.method+"()", ok, error: err, time }; }
	return result; }

async function fillTestData(mgr){ mgr.collection("tabletest");
	await mgr.insertMany("tabletest", [{_id:1, test:"12", hji:"1212", kk:0, cash: {"USD":0.41,"UAH":0.55}, hunta:{erase:{vavan:1, sup:{a:2}}, vava:1}},
		{_id:2, test:"15", hji:"189", kk:5, cash: {"USD":0.12,"UAH":0.99}, hunta:{erase:{vavan:1, sup:{a:89}}, vava:0}},
		{_id:3, test:"14", hji:"119", kk:12, cash: {"USD":0.02,"UAH":0.12}, hunta:{erase:{vavan:4, sup:{a:89}}, vava:1}},
		{_id:5, test:"19", hji:"149", kk:5, cash: {"USD":0.03,"UAH":0.21}, hunta:{erase:{vavan:1, sup:{a:89}}, vava:7}},
		{_id:"sd23ds", test:"19", hji:"149", kk:5, cash: {"USD":0.06,"UAH":0.33}, hunta:{erase:{vavan:1, sup:{a:89}}, vava:7}},
		{test:"19", hji:"149", kk:5, cash: {"USD":0.04,"UAH":0.34}, hunta:{erase:{vavan:1, sup:{a:89}}, vava:7}}]); }
