const tls = require("tls"); const net = require("net"); const fs = require("fs"); 
let engine = require("./ram.js"); const myBSON = require("../lib/myBSON.js");

engine.connect = async function(){ this._init(); let connection=this.connection;
    if(Object.keys(this.Nodes)<=0){ if(connection.peers){ for(let addrid of connection.peers){ this.Nodes[addrid]={}; } delete connection.peers; }
		else{ this.Nodes[ToAddrID(connection.host, connection.port)]={}; } } 
	let resp = await this.reconnect(); 
	//console.log("this._sendReq resp:", await this._sendReq(this.Nodes[Object.keys(this.Nodes)[0]].socket, {cmd:"reqtest"}));
	let mgr=this; setTimeout(async function(){ console.log("this._sendReqAll resp:", await mgr._sendReqAll({cmd:"reqtest"})); },1000);
	return resp[0]; }

engine.reconnect = async function(){ let Nodes = this.Nodes; let mgr=this; let connection=this.connection;
	let tasks=[]; let counter=[0,0,0]; let eventname="connect"; //
	for(let key in Nodes){ if(Nodes[key].socket&&!Nodes[key].socket.destroyed){ counter[1]+=1; continue; } let ip=ParseAddrID(key); let socket;
		if(connection.tls){ socket = new tls.connect({port: ip[1], host: ip[0],
			timeout: 2000, rejectUnauthorized:(!connection.tlsAllowInvalidCertificates) }); eventname="secureConnect";
		}else{ socket = net.createConnection({port: ip[1], host: ip[0], timeout:2000}); } Nodes[key].socket=socket;
		
		tasks.push(new Promise(function(resolve, reject){
			socket.once(eventname, async function(){ counter[0]+=1; console.log("[clusterConnect]: Успешное "+eventname+" подключение к ", ip);
				Nodes[key].socket.on("data", (data)=>OnSocketData(mgr, Nodes[key].socket, data)); Nodes[key].socket.data={addrid:key};
				Nodes[key].socket.write(myBSON.serialize({cmd:"announce_new", token:mgr.NodeBind.token, 
					bind:[mgr.NodeBind.ip,mgr.NodeBind.port], pid:process.pid, getpeers:true})); resolve(true);
			});
			socket.on('error', (error) => { console.log("[clusterConnect]: (!) Ошибка при подключении к ", ip, error.message); socket.destroy(); resolve(false); });
			socket.on('close', () => { console.log("[clusterConnect]: Connection "+socket.remoteAddress+":"+socket.remotePort+" closed."); });
		}));
	} counter[2]=Object.keys(engine.Nodes).length; await Promise.all(tasks); console.log(" -- ReconnectDebug:", counter); return counter; }

// ====================== Низкоуровневая реализация Replica Set ======================

engine.Nodes = {}; let cache={ requestId: 1, requests:{}, peersupd:0 }; 

engine.NodeBind = { ip: "127.0.0.1", port: 13211, token: "123",
  key: fs.readFileSync(__dirname+"/private.key"),
  cert: fs.readFileSync(__dirname+"/public.crt"),
  reopensrv: true, replica:{ isMaster: false, MultiMaster: false, interval: 10000 },
  
};

engine.setBind=function(ip="0.0.0.0", port=0, reopensrv=true){ engine.NodeBind.ip=ip; engine.NodeBind.port=port; engine.NodeBind.reopensrv=reopensrv; };

function CleanupPeers(){ let Nodes = engine.Nodes; for(let key in Nodes){  
		if(!Nodes[key].socket||Nodes[key].socket.destroyed){ if(!Nodes[key].dead){ Nodes[key].dead=1; }else{ delete Nodes[key]; } }
		else if(Nodes[key].dead){ delete Nodes[key].dead; }	} }

function ParseAddrID(addrid){ let splited=addrid.split(":"); if(!splited[1]){ splited[1]=0; } return [splited.slice(0, -1).join(":"), Number(splited.slice(-1)[0])]; }
function ToAddrID(addrid, port){ if(addrid.slice(0,7)==="::ffff:"){ addrid=addrid.slice(7); } addrid+=":"+port; return addrid; }

engine._init=function(){ if(this.nodesrv||!this.connection){ return; } let mgr=this; if(this.connection.bind){ this.NodeBind.port=this.connection.bind.port; this.NodeBind.ip=this.connection.bind.ip; }
	let onconnectname="connection";	if(this.connection.tls){ this.nodesrv=tls.createServer({ key: this.NodeBind.key, cert: this.NodeBind.cert }); onconnectname="secureConnection"; }
	else{ this.nodesrv=net.createServer(); } let nodesrv = this.nodesrv; 
	nodesrv.listen(this.NodeBind.port, this.NodeBind.host, () => {
		this.NodeBind.port=nodesrv.address().port; console.log("[dbmgr] Cluster Server started on port", this.NodeBind.port, "pid:", process.pid); });
	if(mgr.NodeBind.reopensrv){ nodesrv.once("error", function(err){ if(err.code === 'EADDRINUSE'){ nodesrv.listen(0, mgr.NodeBind.host); } }); }

	nodesrv.on(onconnectname, function(socket){ console.log("[NodeSrv]: Connected ", socket.remoteAddress+":"+socket.remotePort);
		socket.on("data", function(data){ OnSocketData(mgr, socket, data); });
		socket.on('error', (error) => { console.log("[NodeSrv]: Ошибка с сокетом ", socket.remoteAddress+":"+socket.remotePort); socket.destroy(); });
		socket.on('close', () => { console.log("[NodeSrv]: Connection "+socket.remoteAddress+":"+socket.remotePort+" closed."); socket.destroy(); });
		setTimeout(function(){ if(!socket.data){ socket.write(myBSON.serialize({error:"Announce Timeout"})); socket.destroy(); } }, 3000); });
	
	mgr.timers={}; mgr.timers.CleanupPeers=setInterval(CleanupPeers, 2000);
	mgr.timers.AnnounceTimer=setInterval(function(){ if(cache.peersupd>0){ mgr.reconnect(); cache.peersupd=0; } }, 2000);
	mgr.timers.replicasetTimer=setInterval(CheckConsistant, 2000, mgr);
	//mgr.timers.PeerLogTimer=setInterval(function(){ console.log(Object.keys(mgr.Nodes), Object.keys(mgr.Nodes).length); }, 3000);
	//mgr.timers.PingTimer=setInterval(function(){ mgr._sendAll({cmd: "ping", pid: process.pid}) }, 3000);
}

engine._sendMsg=function(socket, json){ if(!socket.destroyed){ socket.write(myBSON.serialize(json)); } };
engine._sendAll=function(json, options={}){ let Nodes=this.Nodes; for(let key in Nodes){ if(options.without&&options.without.indexOf(key)>=0){ continue; }
	if(Nodes[key].socket&&!Nodes[key].socket.destroyed){ Nodes[key].socket.write(myBSON.serialize(json)); } } };
engine._sendReq=async function(socket, json){ if(socket.destroyed){ return {error:"Socket destroyed."}; } 
	let requestId = cache.requestId++; if(cache.requestId>9999999){ cache.requestId=1; } json.reqid=requestId; cache.requests[requestId]={};
    // ==== Добавляем в очередь ====
	cache.requests[requestId].promise=new Promise((resolve, reject) => {
        cache.requests[requestId].resolve = resolve; cache.requests[requestId].reject = reject;
		setTimeout(() => { reject("_sendReq: Request "+requestId+" timeout expired."); delete cache.requests[requestId]; }, 5000);
	});	socket.write(myBSON.serialize(json)); return cache.requests[requestId].promise; };
engine._sendReqAll=async function(json, options={}){ let Nodes=this.Nodes; let resps={}, keys=[];
	for(let key in Nodes){ if(options.without&&options.without.indexOf(key)>=0){ continue; }
		if(Nodes[key].socket&&!Nodes[key].socket.destroyed){ keys.push(key); resps[key]=this._sendReq(Nodes[key].socket, json); } }
	let tasks = await Promise.all(Object.values(resps)); for(let i in tasks){ resps[keys[i]]=tasks[i]; } return resps; };

function OnSocketData(socket, rawmsg){ if(!socket.data.datasize){ socket.data.rawdata=Buffer.alloc(0); socket.data.datasize=[4,rawmsg.readInt32LE()]; }
  socket.data.rawdata=Buffer.concat([socket.data.rawdata, rawmsg]); socket.data.datasize[0]+=rawmsg.length;
 	if(socket.data.datasize[0]>=socket.data.datasize[1]){ OnMessage(mgr, socket, myBSON.parse(rawmsg));
		 socket.data.rawdata=socket.data.rawdata.slice(socket.data.datasize[1]); delete socket.data.datasize; } }

function OnMessage(mgr, socket, jmsg){ let sendMsg = mgr._sendMsg.bind(mgr); console.log("OnMessage:", jmsg);
	if(jmsg.cmd==="announce_new"){
		if(jmsg.token!==mgr.NodeBind.token){ sendMsg(socket, {error:"Unauthorized"}); socket.destroy(); return; }
		let addrid=ToAddrID(socket.remoteAddress, jmsg.bind[1]); socket.data={addrid};
		if(jmsg.getpeers){ sendMsg(socket, {cmd:"announce", addrids:Object.keys(mgr.Nodes)}); }
		if(!mgr.Nodes[addrid]){ mgr.Nodes[addrid]={socket, pid:jmsg.pid}; mgr._sendAll({cmd:"announce", addrids:[addrid], immediately:true},{without:[addrid]}); }
		else if(process.pid===jmsg.pid){ sendMsg(socket, {error:"Loop connection"}); mgr.Nodes[addrid].socket.destroy(); socket.destroy(); delete mgr.Nodes[addrid]; return; }
		else{ if(mgr.Nodes[addrid].socket&&!mgr.Nodes[addrid].socket.destroyed){ sendMsg(socket, {error:"Connection replaced with newer"}); mgr.Nodes[addrid].socket.destroy(); } 
			mgr.Nodes[addrid].socket=socket; } return;
	}
	if(!socket.data||!socket.data.addrid){ sendMsg(socket, {error:"Denied"}); socket.destroy(); return; } 
	if(jmsg.cmd==="get_announce"){ sendMsg(socket, {cmd:"announce", addrids:Object.keys(mgr.Nodes)}); }
	if(jmsg.cmd==="announce"){ let addrid="", counter=[0,0];
		for(let i in jmsg.addrids){ addrid=jmsg.addrids[i];
			if(!mgr.Nodes[addrid]){ mgr.Nodes[addrid]={}; counter[0]+=1; }
			else{ counter[1]+=1; }
		} if(jmsg.immediately){ mgr.reconnect(); }else{ cache.peersupd+=counter[0]; }
		console.log(" -- AnnounceDebug:", counter);
	}
	if(jmsg.cmd==="response"){ if(cache.requests[jmsg.reqid]){ cache.requests[jmsg.reqid].resolve(jmsg); delete cache.requests[jmsg.reqid]; return; } }
	if(jmsg.cmd==="reqtest"){ sendMsg(socket, {cmd:"response", reqid:jmsg.reqid, test:"resp"}); } // test
	if(jmsg.cmd==="write_request"){
		//sendMsg(socket, {cmd:"response", reqid:jmsg.reqid, test:"resp"});
	}
	if(jmsg.cmd==="write_data"){ RpcExec(mgr, jmsg.operation, jmsg.opargs); sendMsg(socket, {cmd:"response", reqid:jmsg.reqid, test:"resp"}); }
	
}

function CheckConsistant(mgr){  }

function ReplicateData(){  }

function WriteData(mgr, cmd, opargs){
	switch(cmd){
		case "_insertDocuments": { mgr[cmd]; break; }
		case "_updateDocuments": { break; }
		case "_replaceDocuments": { break; }
		case "_deleteDocuments": { break; }
		case "": { break; }
	}
}

function RpcExec(mgr, cmd, opargs){ return mgr[cmd](...opargs); }

// Подмена функций для отправки запросов на запись.
engine._ram_insertDocuments=engine._insertDocuments;
engine._insertDocuments=function(){ console.log("_insertDocuments подменен успешно ёпта!");
	return engine._ram_insertDocuments(...arguments); }

// Пример использования функции для отправки обновлений
const updateData = {
  action: 'update',
  collection: 'example_collection',
  query: { key: 'example' },
  update: { $set: { value: 'new_value' } },
};

module.exports=engine;
