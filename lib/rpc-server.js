const net = require('net'); const tls = require('tls'); const dgram = require('dgram');
const myBSON = require("./myBSON.js"); let performance = require('perf_hooks').performance;

let rpcfuncs={ rpcservs: [],
	startServer(port=0, bind="::", opts={}){ if(!opts||!("tls" in opts)){ opts.tls=true; } let servs=this.rpcservs, mgr=this;
		return new Promise(function(resolve,reject){ let tcpserv;
			if(opts.tls){ tcpserv = tls.createServer({key: fs.readFileSync('../lib/private.key'), cert: fs.readFileSync('../lib/public.crt')});
		    tcpserv.on('secureConnection', function(socket){ OnSocketConnection(socket, "Session TLS", mgr); }); }
		  else{ tcpserv = net.createServer(); tcpserv.on('connection', function(socket){ OnSocketConnection(socket, "TCP", mgr); }); }
		  tcpserv.listen(port, bind, function(){ resolve(tcpserv.address()); console.log("RPC cервер запущен:", tcpserv.address()); });
			servs.push(tcpserv); })},
	closeServers(){ for(let serv of this.rpcservs){ serv.close(); } return true; }, };

function OnSocketConnection(socket, mode="", mgr){ socket.data={}; console.log(funcs.ShowLogDate()+mode+" подключение: "+socket.remoteAddress+":"+socket.remotePort);
    socket.on("data", function(data){ SockBSONSplit(socket, data, mgr); });
    socket.once("error", function(err){ console.log("У клиента "+socket.remoteAddress+":"+socket.remotePort+" произошла ошибка сокета: "+err); socket.destroy(); });
    socket.once("close", function(){ console.log(funcs.ShowLogDate()+"Клиент "+socket.remoteAddress+":"+socket.remotePort+" отключился."); }); }

function SockBSONSplit(socket, msgdata, mgr){ if(!socket.data.datasize){ socket.data.rawdata=Buffer.alloc(0); socket.data.datasize=[4,msgdata.readInt32LE()]; } console.log("SockBSONSplit debug: ", socket.data.datasize, msgdata.length);
  socket.data.rawdata=Buffer.concat([socket.data.rawdata, msgdata]); socket.data.datasize[0]+=msgdata.length;
 	if(socket.data.datasize[0]>=socket.data.datasize[1]){ OnRpcMessage(socket, socket.data.rawdata.slice(0, socket.data.datasize[1]), mgr);
		 socket.data.rawdata=socket.data.rawdata.slice(socket.data.datasize[1]); delete socket.data.datasize; } }

// ========== RPC Requests Hanler ==========

async function OnRpcMessage(socket, msgdata, mgr){ let time1=performance.now(), times=[]; times[0]=performance.now();
  if(socket.rinfo){ console.log("Request from: "+socket.rinfo.address+":"+socket.rinfo.port); }
  else{ console.log("TCP Request from: "+socket.remoteAddress+":"+socket.remotePort);
  console.log("TCP data length:", msgdata.length); } times[0]=performance.now()-times[0];
  // === parse resp ===
  times[1]=performance.now(); let qrpc = myBSON.parse(msgdata); times[1]=performance.now()-times[1]; console.log(qrpc);
  // === processing response ===
  times[2]=performance.now(); let qresp={}, qerr, alogin="";
	if(!alogin){ SockWrite(socket, myBSON.serialize({reqId:qrpc.reqId, err:"Unauthorized."})); return; }
  if(qrpc.cat){ qresp=await mgr[qrpc.cat][qrpc.method](...qrpc.params).catch(function(err){qerr=err;}); }
	else{ qresp=await mgr[qrpc.method](...qrpc.params).catch(function(err){qerr=err;}); }
  times[2]=performance.now()-times[2]; console.log("qresp debug:", qresp, " | qerr:", qerr); console.log("qresp serialized:", myBSON.serialize({reqId:qrpc.reqId, resp:qresp}), myBSON.serialize({reqId:qrpc.reqId, resp:qresp}).length);
  // === send resp ===
  times[3]=performance.now(); qresp={reqId:qrpc.reqId, resp:qresp}; if(qerr){ qresp.err=qerr; }
	SockWrite(socket, myBSON.serialize({reqId:qrpc.reqId, resp:qresp}));
	times[3]=performance.now()-times[3];

  console.log("- PreParse time:", times[0].toFixed(3));
  console.log("- myBSON.parse time:", times[1].toFixed(3));
  console.log("- Processing time:", times[2].toFixed(3));
  console.log("- myBSON.serialize time:", times[3].toFixed(3));
  console.log("--=> Total Query time:", (performance.now()-time1).toFixed(3));
}

function SockWrite(socket, data){ if(socket.write){ socket.write(data); return; }
  else{ socket.send(data, socket.rinfo.port, socket.rinfo.address); return; } }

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

let fs = require("fs"); funcs.fs={
	ConfigRead(fpath, options={}){ let data=""; let lnk=this;
		if(options.async){ return new Promise(function(resolve, reject){
				fs.readFile(fpath, "utf8", (err, data) => { if(err){ if(options.errskip){ if(options.array){ resolve([]); }else{ resolve({}); } }
					else reject(err); } else resolve(lnk.ConfigParse(data, options)); }); }); }
		else{ try{ data = fs.readFileSync(fpath, "utf8"); return this.ConfigParse(data, options); }
				catch(err){ if(options.errskip){ if(options.array){ return []; }else{ return {}; } }
					else{ throw "Config read error: "+fpath+": "+err.message; } } } },
	ConfigParse(data="", options={}){ if(!options.endl){ options.endl="\n"; }
	  const lines = data.split(options.endl); let config=options.array ? [] : {};
	  if(options.defobj&&!options.array){ config=options.defobj; } if(!options.delimiter){ options.delimiter="="; }
		for (const line of lines){ const tline = line.trim(); if(tline.startsWith('#') || tline === "") { continue; }
		  if(options.array){ config.push(line); continue; }
			let [key, ...value] = tline.split(options.delimiter); value=value.join(options.delimiter).trim();
			if(options.simple){}else if(!isNaN(Number(value))){ value=Number(value); }else if(value==="true"&&value[0]!=="\""){ value=true; }
			else if(value==="false"&&value[0]!=="\""){ value=false; }else{ value=value.replace(/["']/g, ''); }
			if(options.simple){ config[key.trim()] = value; }else{ _setNestedValue(config, key.trim(), value); } }
		if(options.array&&config.length<=0&&options.defobj){ return options.defobj; } return config; },

	ConfigWrite(fpath, config, options = {}){ const data = this.ConfigSerialize(config, options);
	  if (options.async){ return new Promise(function(resolve, reject){
	      fs.writeFile(fpath, data, (err) => { if (err) reject(err); else resolve(true); }); }); }
		else{ try{ fs.writeFileSync(fpath, data, 'utf8'); return true; } catch (err) { throw "Config write error: "+fpath+": "+err.message; } }	},
  ConfigSerialize(obj, options={}, parentKey=""){
		let result = ""; const delimiter = options.delimiter || "="; const endl = options.endl || "\n";
		for (const key in obj){ const fullKey = parentKey ? `${parentKey}.${key}` : key; const value = obj[key];
	    if (typeof value === "object" && !Array.isArray(value) && value !== null){ result+=this.ConfigSerialize(value, options, fullKey); } else {
	      const stringValue = typeof value === "string" ? `"${value}"` : value;
	      result += fullKey+" "+delimiter+" "+stringValue+endl; }
		} return result;
  },
};

module.exports=rpcfuncs;
