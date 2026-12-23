const net = require('net'); const tls = require('tls'); const dgram = require("dgram");
const fs = require('fs'); const CBOR = require("../lib/myCBOR.js"); const ram = require("./ram.js"); let RPC_DEBUG=false;

let engine = Object.assign({}, ram); engine.RPCCall=RPCCall; engine.RPCQuery=RPCQuery;

const rpcMethods = ["listDatabases", "listCollections", "createCollection", "dropCollection", "find",
	"_insertDocuments", "_updateDocuments", "_replaceDocuments", "_deleteDocuments", 
	"stats", "elemsCount", "loadDb", "saveDb"];
rpcMethods.forEach(fName => { 
	if(RPC_DEBUG){ engine[fName] = function(...args){ console.log(`[#RPC engine] ${fName} подмешан успешно.`); return this.RPCCall(fName, args); }; }
	else{ engine[fName] = function(...args){ return this.RPCCall(fName, args); }; } }); 

engine.connect = function(){ let connection=this.connection; let mgr=this; return new Promise(function(resolve, reject){
	if(mgr.socket&&!mgr.socket.destroyed){ return false; } let eventname="connect";
	if(connection.tls){ mgr.socket = new tls.connect({port: connection.port, host: connection.host,
			timeout: 5000, rejectUnauthorized:(!connection.tlsAllowInvalidCertificates) }); eventname="secureConnect";
	}else{ mgr.socket = net.createConnection({port: connection.port, host: connection.host}); }
	mgr.socket.once(eventname, function(){ console.log("Успешное "+eventname+" подключение"); 
		mgr.socket.data={auth: false, rawbuf: Buffer.alloc(0), datasz: [0,0], };
		mgr.socket.on("data", (data)=>CBORSplit.call(mgr, mgr.socket, data)); resolve(true); });
	mgr.socket.once("error", (error) => { mgr.connected=false; mgr.socket.destroy(); reject(error); });
	mgr.socket.once("close", () => { mgr.connected=false; });
}); },
engine.close = function(){ this.socket.destroy(); return true; }

let cache={ reqId: 0, requests:{} };

// ========= CBOR Packet Parser =========
function CBORSplit(socket, chunk){ const sdata=socket.data, mgr=this; sdata.rawbuf = Buffer.concat([sdata.rawbuf, chunk]); 
	let cbst = {offset: 0}, dsz = sdata.datasz; //if(!sdata.datasz){ sdata.rawbuf=Buffer.alloc(0); sdata.datasz=[0,0]; }
	while(sdata.rawbuf.length>0){ let bf = sdata.rawbuf;
		if(dsz[1]===0){ cbst.offset=0; let len = CBOR.parseLen(bf, cbst); if(len>0){ dsz[0]=cbst.offset; dsz[1]=len; }else{ break; } }
		if(bf.length < dsz[0]+dsz[1]) break; const body = bf.slice(dsz[0], dsz[0]+dsz[1]); sdata.rawbuf = bf.slice(dsz[0]+dsz[1]); dsz[0]=0; dsz[1]=0;
		try{ onRpcMsg.call(mgr, socket, CBOR.parse(body)); }catch(e){ console.error("CBORSplit err:", e); } } }

// ========== RPC Requests Handler ==========

function onRpcMsg(socket, body){ if(RPC_DEBUG) console.log("OnMessage:", body); let reqId = body.reqId, req=cache.requests[reqId];
	if(reqId!=null&&req){ req.resolve(body); CompleteReq(reqId); return; } }

async function RPCCall(fName, args){ let socket=this.socket||opts.socket; let r=await TCPQuery(this.socket, { fName, args }); 
	if(r.rsp!==undefined){ return r.rsp; }else{ return Promise.reject(r.err); } }
async function RPCQuery(request, opts={}){ let socket=this.socket||opts.socket; opts.socket=socket; return TCPQuery(this.socket, request); }

function TCPQuery(socket, req={}, timeout=3000){ let reqId = cache.reqId++; if(cache.reqId>0xFFFFFFFE) cache.reqId=0; req.reqId=reqId;
	let promise=new Promise((resolve, reject) => { 
		let timer=setTimeout(() => { reject("TCPQuery: Request "+reqId+" timeout expired."); delete cache.requests[reqId]; }, timeout);
		cache.requests[reqId] = { resolve, reject, timer }; 
	}); cache.requests[reqId].promise=promise; sendMsg(socket, req); //console.log("========= SEND(Obj):",request); // SEND LOG:
	return cache.requests[reqId].promise; }
	
function CompleteReq(reqId){ clearTimeout(cache.requests[reqId].timer); delete cache.requests[reqId]; }

// =========================================

function CBORPacket(obj={}){ let packet = CBOR.serialize(obj); let lenBuf=Buffer.alloc(CBOR._calcLenSz(packet.length));
	CBOR.writeLen(lenBuf, packet.length); return Buffer.concat([lenBuf, packet]); }
function sendMsg(socket, obj={}){ socket.write(CBORPacket(obj)); }

module.exports=engine;
