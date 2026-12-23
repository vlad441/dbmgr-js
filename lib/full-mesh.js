//Cluster -> Topology (Transport): Full-Mesh
const tls = require("tls"); const net = require("net"); const fs = require("fs"); const crypto = require("crypto");
const EventEmitter = require("events"); const CBOR = require("./myCBOR.js");
function Sleep(msec){ return new Promise(function(resolve){ setTimeout(()=>resolve(), msec); }); }
function GetTimestamp(){ return Math.floor(Date.now()/1000); }

class Node {
    constructor(d = {}){
        this.host = ("host" in d)?d.host:"127.0.0.1";
        this.port = ("port" in d)?d.port:13511;
        this.state = ("state" in d)?d.state:0;
		this.lastupd = d.lastupd!=null?d.lastupd:Math.floor(Date.now()/1000);
		if(d.pid!=null) this.pid=d.pid;
		if(d.uuid!=null) this.uuid=d.uuid;
		Object.defineProperty(this, "socket", { value: d.socket!=null?d.socket:null, writable: true, configurable: true, enumerable: false });
		Object.defineProperty(this, "_mesh", { value: d._mesh!=null?d._mesh:null, writable: true, configurable: true, enumerable: false });
        this.tls = d.tls!=null?d.tls:true;
    }
	update(){ this.lastupd = GetTimestamp(); }
	updInfo(ndata){ let n=this; if(ndata.pid) n.pid=ndata.pid; if(ndata.uuid) n.uuid=ndata.uuid; if(ndata.name) n.name=ndata.name; }

    connect(timeout=2000){ let eventname = "connect"; let host = this.host; let port = this.port; let mesh=this._mesh;
        if(this.tls){ this.socket = tls.connect({ port, host, timeout, rejectUnauthorized: !mesh.opts.tlsAllowInvalidCertificates }); eventname = "secureConnect"; } 
		else{ this.socket = net.createConnection({ port, host, timeout }); } let socket = this.socket; let node = this;
		
		return new Promise(function(resolve, reject){
			socket.once(eventname, function(){ console.log("[Full-Mesh Node]: "+eventname+" to ", host, port); node.state=1; node.update(); 
				initSockData(socket); socket.on("data", (chunk) => mesh.CBORSplit(socket, chunk));
				node.send({ cmd: "_auth", psk: mesh.psk, host: mesh.node.host, port: mesh.node.port, pid: process.pid, uuid: mesh.node.uuid });
				resolve(socket); });
				
			socket.once('error', (err) => { console.log("[Full-Mesh Node]: (!) Ошибка при подключении ", host, port, err.message); node.disconnect(); reject(err.message); });
			socket.once('close', () => { console.log("[Full-Mesh Node]: Connection "+host+":"+port+" closed."); node.disconnect(); });
		});
	}
	toShort(){ let n=this; let node={ host: n.host, port: n.port, state: n.state, }; if(n.pid) node.pid=n.pid; if(n.uuid) node.uuid=n.uuid; return node; }
	
	async reconnect(timeout=2000, interval=3000, maxtrys=0){ let trys=0;
		while(this.host&&this.port){ let resp = await this.connect().catch(); if(this.isAlive()) return resp; trys++; await Sleep(3000); }; }
	
	isAlive(){ return this.socket&&!this.socket.destroyed&&this.state>=1; }
	isSame(n2){ let n=this; return n.host===n2.host&&n.port===n2.port; }
	disconnect(){ if(this.state>0) this.update(); this.state=0; if(this.socket) this.socket.destroy(); this.socket=null; }
	
	getAddrID(){ return ToAddrID(this.host, this.port); }
	send(obj={}){ sendMsg(this.socket, obj); }
}

class Mesh extends EventEmitter {
    constructor(d={}){ super();
        this.name = ("name" in d)?d.name:"Def";
        this.opts = { key: d.key||null, cert: d.cert||null, tls: d.tls!=null?d.tls:true, tlsAllowInvalidCertificates: d.tlsAllowInvalidCertificates===true, reopensrv: true };
        this.node = new Node(d); this.node.pid = process.pid; //this.node.uuid=UUIDStr(crypto.randomBytes(16));
        this.nodes = {};
        this.psk = d.psk!=null?d.psk:"";
        this.authTimeout = d.authTimeout!=null?d.authTimeout:3000;
        this.requests = {}; this.reqId=0;
		Object.defineProperty(this, "srv", { value: null, writable: true, configurable: true, enumerable: false });
        this.CBORSplit = CBORSplit.bind(this);
		this.checkInverval=2;
		this.checkTimer=setInterval(NodesAliveChecker, this.checkInverval*1000, this);
		this.sendMsg = sendMsg;
    }
	getNode(ndata){ return this.nodes[ToAddrID(ndata.host, ndata.port)]; }
	getNodeID(ndata){ return ToAddrID(ndata.host, ndata.port); }

    // Инициализация сети по списку известных стартовых адресов (seed peers)
    async init(peers=[]){ await this.startSrv(); for(let ninfo of peers){ if(this.node.isSame(ninfo)) continue; this.addNode(ninfo); }
		return await this.connect(); } //this.opts.tlsAllowInvalidCertificates

    async connect(){ let tasks = []; let mesh=this;
        for(let key in this.nodes){ let node = this.nodes[key]; if(node.isAlive()) continue;
            tasks.push(node.connect().catch(()=>{})); } await Promise.all(tasks); return true; }

    addNode(d={}){ d.tls=d.tls!=null?d.tls:this.opts.tls; d._mesh=this; let n = new Node(d); this.nodes[n.getAddrID()] = n; return n; }
	delNode(ndata){ let nid=getNodeID(ndata); delete this.nodes[ToAddrID(n.host, n.port)]; }

    startSrv(){ let utls = this.opts.tls; let eventname = "connection"; let mesh = this;
        if(utls){ eventname = "secureConnection"; try{ this.srv = tls.createServer({ key: fs.readFileSync(this.opts.key), cert: fs.readFileSync(this.opts.cert), }); }
			catch(err){ return Promise.reject("Create TLS server error: "+err); } }
		else{ this.srv = net.createServer(); } let srv = this.srv; let mgr = this;
		
		srv.on(eventname, function (socket){ initSockData(socket); console.log(`[Full-Mesh Srv][${mgr.name}]: New incoming connection: ${socket.remoteAddress}:${socket.remotePort}`);		
            socket.on("data", function (chunk) { mgr.CBORSplit(socket, chunk); });
			socket.once("error", (error) => { socket.destroy(); console.log(`[Full-Mesh Srv][${mgr.name}]: Sock Error ${socket.remoteAddress}:${socket.remotePort} -> ${error.message}`); 
				if(!socket.data||!socket.data.node) return; socket.data.node.disconnect(); });
				
			socket.once("close", () => { socket.destroy(); console.log(`[Full-Mesh Srv][${mgr.name}]: Connection ${socket.remoteAddress}:${socket.remotePort} closed.`); 
				if(!socket.data||!socket.data.node) return; socket.data.node.disconnect(); });
			if(mesh.auth>0){ setTimeout(function(){ if(socket.destroyed) return; if(!socket.data||socket.data.auth!==true){
				sendMsg(socket, { err: "Unauthorized: Auth Timeout" }); socket.destroy(); } }, mgr.authTimeout); }   
        });
		
		return new Promise((resolve) => {    
            srv.listen(this.node.port, this.node.host, () => { mgr.node.port = srv.address().port; resolve();
                console.log(`[Full-Mesh Srv][${mgr.name}] Server started on port ${mgr.node.port} (pid: ${process.pid})`); });

            if(this.opts.reopensrv){
                srv.once("error", function (err){ if(err.code!=="EADDRINUSE") return;
					srv.listen(0, mgr.node.host); console.log(`[Full-Mesh Srv]: Port ${mgr.node.port} busy, switching to random...`); }); }
		});
    }

    broadcast(obj={}){ let packet = formatPacket(obj); 
		for(let key in this.nodes){ let node = this.nodes[key]; if(node.isAlive()){ node.socket.write(packet); } } }
		
	send(addrid, obj={}){ let node = this.nodes[addrid]; if(!node || !node.socket || node.socket.destroyed) return false; node.send(obj); }
	
    request(addrid, req={}, timeout=3000){ let node = this.nodes[addrid];
        if(!node || !node.socket || node.socket.destroyed){ return Promise.reject(new Error(`Node ${nodeKey} is not connected`)); }
        let reqId = this.reqId++; if(this.reqId > 0xFFFFFFFE) this.reqId=0; req.reqId = reqId;
        
        return new Promise((resolve, reject) => {
            let timer = setTimeout(() => { if(!this.requests[reqId]) return;
                delete this.requests[reqId]; reject(new Error(`Request timeout expired (${timeout}ms) for node ${nuuid}`)); }, timeout);
            this.requests[reqId] = { resolve, reject, timer }; node.send(req);
        });
    }
	_listNodes(){ let list=[]; for(let key in this.nodes){ let n=this.nodes[key]; list.push(n.toShort()); } list.push(this.node.toShort()); return list; }
}

function NodesAliveChecker(mesh){ let interval=mesh.checkInverval; let nowTime=GetTimestamp();
	for(let key in mesh.nodes){ let node=mesh.nodes[key]; if(node.isAlive()) continue;
		if(nowTime<node.lastupd+(interval*3)){ node.connect().catch(()=>{}); }
		else{ node.disconnect(); delete mesh.nodes[key]; }
	}
	//console.log("[#DEBUG] NodesAliveChecker: ", mesh.nodes);
}

function ClearDeadNodes(mesh){ for(let key in mesh.nodes){ if(node.isAlive()) continue; node.disconnect(); delete mesh.nodes[key]; } }

function initSockData(socket){ socket.data={rawbuf: Buffer.alloc(0), datasz:[0,0]}; }

function UUIDStr(buff){ return formatUUID(buff); }
function formatUUID(buff){ const hex = buff.toString('hex');
	return [ hex.slice(0,8), hex.slice(8,12), hex.slice(12,16), hex.slice(16,20), hex.slice(20)].join('-'); }

function ToAddrID(host, port){ 
	if(host.startsWith("::ffff:")){ return host.slice(7)+":"+port; }
	else if(host.includes(":")){ return "["+host+"]:"+port; }else{ return host+":"+port; } }

module.exports = Mesh;

// ========= Парсинг пакетов CBOR =========
function CBORSplit(socket, chunk){ const sdata=socket.data, mesh=this; //if(!sdata.datasz){ sdata.rawbuf=Buffer.alloc(0); sdata.datasz=[0,0]; }
	sdata.rawbuf = Buffer.concat([sdata.rawbuf, chunk]); let cbst = {offset: 0};
	while(sdata.rawbuf.length>0){ let bf = sdata.rawbuf;
		if(sdata.datasz[1]===0){ cbst.offset=0; let len = CBOR.parseLen(bf, cbst); 
			if(len>0){ sdata.datasz[1]=len; sdata.rawbuf = sdata.rawbuf.slice(cbst.offset); }else{ break; } }
		if(sdata.rawbuf.length < sdata.datasz[1]) break; const msgBody = sdata.rawbuf.slice(0, sdata.datasz[1]);
		try{ onMeshMsg.call(mesh, socket, CBOR.parse(msgBody)); }catch(e){ console.error("CBORSplit err:", e); }
		sdata.rawbuf = sdata.rawbuf.slice(sdata.datasz[1]); sdata.datasz[0]=0; sdata.datasz[1]=0;
	}
}

function onMeshMsg(socket, msg){ let mesh = this, node;
    if(msg.cmd==="_auth"){ if(socket.data&&socket.data.auth===true){ sendMsg(socket, { err: "Already logged" }); return; }
        if(msg.psk !== mesh.psk){ sendMsg(socket, { err: "Unauthorized: Bad Token" }); return socket.destroy(); }
		let myid = ToAddrID(mesh.node.host, mesh.node.port); let nodeId = mesh.getNodeID(msg);
        if(msg.pid === process.pid && myid === nodeId){ sendMsg(socket, { err: "Loop connection detected" }); return socket.destroy(); }
		socket.data.auth = true; node=mesh.nodes[nodeId]?mesh.nodes[nodeId]:mesh.addNode(msg);
		if(node.isAlive()){ console.log(`[Mesh][${mesh.name}]: Обнаружено дублирующее соединение от ${nodeId}`); }
        socket.data.node=node; node.socket=socket; node.state=1; sendMsg(socket, { cmd: "_auOk", list: mesh._listNodes() });
		mesh.broadcast({cmd:"_announce", one:node.toShort()}); console.log("[#DEBUG] nodes: ", mesh.nodes); return; }

    if(mesh.auth>0&&(!socket.data||!socket.data.auth)){ sendMsg(socket, { err: "Access Denied: Not authenticated" }); return socket.destroy(); }
	
	if(msg.cmd==="_auOk"){ socket.data.auth = true; checkAnnounce(mesh, msg.list); return; }
	if(msg.cmd==="_announce"){ let list=[]; if(msg.list) list.concat(msg.list); if(msg.one) list.push(msg.one); checkAnnounce(mesh, list);  } //return;
	if(msg.cmd==="ping"){ sendMsg(socket, { cmd: "noop" }); return; }
	if(msg.cmd==="noop"){ if(socket.data.node) socket.data.node.update(); return; }

    if(msg.reqId&&mesh.requests[msg.reqId]){ let req = mesh.requests[msg.reqId]; if(req){ req.resolve(msg); CompleteReq(mesh, msg.reqId); return; } }
	
	mesh.emit("packet", socket, msg);
}

function CompleteReq(mesh, reqId){ clearTimeout(mesh.requests[reqId].timer); delete mesh.requests[reqId]; }

function checkAnnounce(mesh, list=[]){ let newDiscovered = false;
	for(let ndata of list){ let n=mesh.nodes[ToAddrID(ndata.host, ndata.port)]; if(mesh.node.isSame(ndata)) continue;
		if(n){ n.updInfo(ndata); }else{ mesh.addNode(ndata); newPeersDiscovered = true; }
	} if(newDiscovered) mesh.connect(); return; }

function formatPacket(obj={}){ let packet = CBOR.serialize(obj); let lenBuf=Buffer.alloc(CBOR._calcLenSz(packet.length));
	CBOR.writeLen(lenBuf, packet.length); return Buffer.concat([lenBuf, packet]); }

function sendMsg(socket, obj={}){ socket.write(formatPacket(obj)); }