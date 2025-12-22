const net = require('net'); const tls = require('tls'); const dgram = require("dgram");
const fs = require('fs'); const myBSON = require("../lib/myBSON.js");

let engine = {
	connect(){ let connection=this.connection; let mgr=this; return new Promise(function(resolve, reject){
		if(this.socket&&!this.socket.destroyed){ return false; } let eventname="connect";
		if(connection.tls){ mgr.socket = new tls.connect({port: connection.port, host: connection.host,
				timeout: 5000, rejectUnauthorized:(!connection.tlsAllowInvalidCertificates) }); eventname="secureConnect";
		}else{ mgr.socket = net.createConnection({port: connection.port, host: connection.host}); }
		mgr.socket.once(eventname, async function(){ mgr.socket.data={}; console.log("Успешное "+eventname+" подключение");
		  mgr.socket.on("data", (data)=>SockBSONSplit(mgr.socket, data));
			//Authentification
		  //let resp = await mgr._MongoAuth(); mgr.socket._wireprotocol=mgr.wire;
			resolve(true);
		});
		mgr.socket.on('error', (error) => { this.connected=false; mgr.socket.destroy(); reject(error); });
		mgr.socket.on('close', () => { this.connected=false; });
	});},
	async close(){ this.socket.destroy(); return true; },
	// ====== mongodb wire: Collections ======
	listDatabases(){ return this.RPCQuery({ method:"listDatabases", params:[]}); },
	listCollections(){ return this.RPCQuery({ method:"listCollections", params:[]}); },
	createCollection(collectionName, options){ return this.RPCQuery({ method:"createCollection", params:[collectionName, options]}); },
	dropCollection(collectionName, options){ return this.RPCQuery({ method:"dropCollection", params:[collectionName, options]}); },
	// ====== mongodb wire: CRUD ======
	find(collectionName, filter, options){ return this.RPCQuery({ method:"find", params:[collectionName, filter, options]}); },
	findOne(collectionName, filter, options){ return this.RPCQuery({ method:"findOne", params:[collectionName, filter, options]}); },

	insert(collectionName, document, options){ return this.RPCQuery({ method:"insert", params:[collectionName, document, options]}); },
	insertMany(collectionName, documents, options){ return this.RPCQuery({ method:"insertMany", params:[collectionName, documents, options]}); },
	insertOne(collectionName, document, options){ return this.RPCQuery({ method:"insertOne", params:[collectionName, document, options]}); },

	update(collectionName, filter, update, options){ return this.RPCQuery({ method:"update", params:[collectionName, filter, update, options]}); },
	updateMany(collectionName, filter, update, options){ return this.RPCQuery({ method:"updateMany", params:[collectionName, filter, update, options]}); },
	updateOne(collectionName, filter, update, options){ return this.RPCQuery({ method:"updateOne", params:[collectionName, filter, update, options]}); },

	replace(collectionName, filter, replacement, options){ return this.RPCQuery({ method:"replace", params:[collectionName, filter, replacement, options]}); },
	replaceOne(collectionName, filter, replacement, options){ return this.RPCQuery({ method:"replaceOne", params:[collectionName, filter, replacement, options]}); },

	deleteOne(collectionName, filter){ return this.RPCQuery({ method:"deleteOne", params:[collectionName, filter]}); },
	deleteMany(collectionName, filter){ return this.RPCQuery({ method:"deleteMany", params:[collectionName, filter]}); },
	countDocuments: (collectionName, filter) => this.elemsCount(collectionName, filter),
	stats(collectionName){ return this.RPCQuery({ method:"stats", params:[collectionName]}); },
    // ====== other functions =====
	count: (collectionName, filter) => this.elemsCount(collectionName, filter),
	elemsCount(collectionName, filter={}){ return this.RPCQuery({ method:"elemsCount", params:[collectionName, filter]}); },
	users:{
		async list(dbname="admin", options={}){  },
	}, RPCQuery,
};

let cache={ reqId: 0, requests:{} };
		 
function SockBSONSplit(socket, buff){ socket.data.buff=Buffer.concat([socket.data.buff, buff]);
    while(true){ if(socket.data.buff.length < 4){ break; } let bSize = BSON.readSz(socket.data.buff, 0);
        if(socket.data.buff.length < bSize){ break; } OnMessage(socket, socket.data.rawdata.slice(0, socket.data.datasize[1]));
        socket.data.buff = socket.data.buff.slice(bSize); } }

function OnMessage(socket, msgdata){ console.log("OnMessage:", msgdata);
	let parsed = myBSON.parse(msgdata); let reqId = parsed.reqId;
	if(cache.requests[reqId]){ cache.requests[reqId].resolve(parsed.resp); delete cache.requests[reqId]; } }

function RPCQuery(request, opts={}){ let socket=this.socket||opts.socket, params=[]; opts.socket=socket; for(let param of request.params){
		if(typeof(param)!=="undefined"){ params.push(param); } } request.params=params; return TCPQuery(request, opts); }

function TCPQuery(request, opts={}){ let socket=this.socket||opts.socket;
	let reqId = cache.reqId++; if(cache.reqId>9999999){ cache.reqId=0; }
  request.reqId=reqId; request = myBSON.serialize(request); cache.requests[reqId]={};
	cache.requests[reqId].promise=new Promise((resolve, reject) => {
				cache.requests[reqId].resolve = resolve; cache.requests[reqId].reject = reject;
		setTimeout(() => { reject("TCPQuery: Request "+reqId+" timeout expired."); delete cache.requests[reqId]; }, 3000);
	});	SockWrite(socket, request); //console.log("========= SEND:",myBSON.parse(request));// SEND LOG:
	return cache.requests[reqId].promise; }

// =========================================

function SockWrite(socket, data){ if(socket.write){ socket.write(data); return; }
  else{ socket.send(data, socket.rinfo.port, socket.rinfo.address); return; } }

module.exports=engine;
