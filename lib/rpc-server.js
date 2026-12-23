const net = require('net'); const tls = require('tls'); const dgram = require('dgram');
const myBSON = require("./myBSON.js"); let performance = require('perf_hooks').performance;
const CBOR = require("./myCBOR.js"); let RPC_DEBUG=false;

let rpcapi={ rpcservs: [],
	runServer(port=0, bind="::", opts={}){ if(opts.tls==null){ opts.tls=this.connection.tls; } let servs=this.rpcservs, mgr=this;
		if(!opts.key) opts.key=__dirname+"/private.key"; if(!opts.cert) opts.cert=__dirname+"/private.key";
		return new Promise(function(resolve,reject){ let tcpserv, eventname = "secureConnection";
			if(opts.tls){ tcpserv = tls.createServer({key: fs.readFileSync(opts.key), cert: fs.readFileSync(opts.cert)}); }
			else{ eventname = "connection"; tcpserv = net.createServer(); }
			tcpserv.on(eventname, function(socket){ OnSocketConnection.call(mgr, socket); });
			tcpserv.listen(port, bind, function(){ resolve(tcpserv.address()); 
				console.log(eventname==="connection"?"[TCP]":"[TLS]", "RPC cервер запущен:", tcpserv.address()); }); servs.push(tcpserv); }); },
	closeServers(){ for(let key in this.rpcservs){ this.rpcservs[key].close(); delete this.rpcservs[key]; } return true; }, };

function OnSocketConnection(socket){ let mgr=this; socket.data={auth: false, rawbuf: Buffer.alloc(0), datasz: [0,0], };
	console.log(funcs.ShowLogDate()+" New connection: "+socket.remoteAddress+":"+socket.remotePort);
    socket.on("data", function(data){ CBORSplit.call(mgr, socket, data); });
    socket.once("error", function(err){ console.log("У клиента "+socket.remoteAddress+":"+socket.remotePort+" произошла ошибка сокета: "+err); socket.destroy(); });
    socket.once("close", function(){ console.log(funcs.ShowLogDate()+"Клиент "+socket.remoteAddress+":"+socket.remotePort+" отключился."); }); }

// ========= CBOR Packet Parser =========
function CBORSplit(socket, chunk){ const sdata=socket.data, mgr=this; sdata.rawbuf = Buffer.concat([sdata.rawbuf, chunk]); 
	let cbst = {offset: 0}, dsz = sdata.datasz; //if(!sdata.datasz){ sdata.rawbuf=Buffer.alloc(0); sdata.datasz=[0,0]; }
	while(sdata.rawbuf.length>0){ let bf = sdata.rawbuf;
		if(dsz[1]===0){ cbst.offset=0; let len = CBOR.parseLen(bf, cbst); if(len>0){ dsz[0]=cbst.offset; dsz[1]=len; }else{ break; } }
		if(bf.length < dsz[0]+dsz[1]) break; const body = bf.slice(dsz[0], dsz[0]+dsz[1]); sdata.rawbuf = bf.slice(dsz[0]+dsz[1]); dsz[0]=0; dsz[1]=0;
		try{ onRpcMsg.call(mgr, socket, CBOR.parse(body)); }catch(e){ console.error("CBORSplit err:", e); } } }

// ========== RPC Requests Handler ==========

async function onRpcMsg(socket, qrpc){ let mgr=this; let time1; if(RPC_DEBUG) time1=performance.now(), times=[];
	if(RPC_DEBUG) console.log("RpcMsg:", qrpc);
	let qresp={}, qerr, alogin="";
	//if(!alogin){ sendMsg(socket, {reqId:qrpc.reqId, err:"Unauthorized."}); return; }
	if(RPC_DEBUG) console.log("[#] DEBUG fName:", qrpc.fName);
	try{ if(qrpc.cat){ qresp = await mgr[qrpc.cat][qrpc.fName](...qrpc.args); } 
		 else{ qresp = await mgr[qrpc.fName](...qrpc.args); } }catch(err){ qerr = err; }
	if(qerr){ qresp.err=qerr; } sendMsg(socket, {reqId:qrpc.reqId, rsp:qresp});

	if(RPC_DEBUG) console.log("--=> Total Query time:", (performance.now()-time1).toFixed(3));
}

function RpcExec(mgr, method, args){ return mgr[method](...args); }

function formatPacket(obj={}){ let packet = CBOR.serialize(obj); let lenBuf=Buffer.alloc(CBOR._calcLenSz(packet.length));
	CBOR.writeLen(lenBuf, packet.length); return Buffer.concat([lenBuf, packet]); }
function sendMsg(socket, obj={}){ socket.write(formatPacket(obj)); }

// =================== ===================
let funcs={
	ShowDate(date=new Date()){ let resp=""; if(date.getDate()<10){ resp+="0"; } resp+=date.getDate()+"."; if(date.getMonth()+1<10){ resp+="0" }
		resp+=Number(date.getMonth()+1)+"."+date.getFullYear()+" "+date.getHours()+":"; if(date.getMinutes()<10){ resp+="0" } resp+=date.getMinutes(); return resp; },
	ShowLogDate(){ return "["+funcs.ShowDate(new Date())+"] "; },
	ShowReverseDate(date=new Date()){ let resp=date.getFullYear()+"-";
		if(date.getMonth()+1<10){ resp+="0" } resp+=Number(date.getMonth()+1)+"-"; if(date.getDate()<10){ resp+="0"; } resp+=date.getDate()
		resp+=" "+date.getHours()+":"; if(date.getMinutes()<10){ resp+="0" } resp+=date.getMinutes(); return resp; },

  GenRandStr(length, letters="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz1234567890")
	{ if(isNaN(Number(length)) === true || Number(length) <= 0){ length=1; } let res="";
		for(var i=0;i<length;i++){res+=letters[Math.floor(Math.random()*letters.length)]; } return res; },
	randInt(min, max){ return Math.floor(Math.random() * (max - min + 1)) + min; },
	async evalfunc(code){ let result = ""; try{ result = await eval(code); } catch(err){ result = err.name+": "+err.message; }finally{ return result; } },
	Sleep(msec){ return new Promise(function(resolve){ setTimeout(function(){ resolve(); }, msec); }); },
};

let fs = require("fs"); module.exports=rpcapi;
