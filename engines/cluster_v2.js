const tls = require("tls"); const net = require("net"); const fs = require("fs");
//Алгоритмы распределенного консенсуса: Raft, Paxos, Zab (Zookeeper Atomic Broadcast), PBFT (Practical Byzantine Fault Tolerance), Tendermint
//Алгоритмы распределенного консенсуса без лидера: CRDTs, Gossip, Dynamo-Style Consistency(Apache Cassandra, Amazon DynamoDB)
//Topology (Transport): Full-Mesh, libp2p, UDP, etc.
//Discovery: Static, Gossip, DHT, etc. //Протокол Weaviate?
let Mesh = require("../lib/full-mesh.js");

function CreateEngine(){
	/// === Simplest Distribited impl ===
	const ram = require("./ram.js"); //const engine=Object.create(ram); //Прототипное наследование
	const engine=Object.assign({}, ram);

	//engine.setPeers = function(peers=[]){ this.initPeers=peers; }
	//engine.setBind = function(){}

	engine.connect = async function(peersList=[]){ let mgr=this; let connection=this.connection; //_init.call(mgr);
		if(!mgr.mesh) Object.defineProperty(mgr, "mesh", { value: new Mesh(connection), writable: true, configurable: true, enumerable: false });
		let mesh = this.mesh; mesh.init(peers).then(function(){ console.log("[#Cluster Connect]", mesh._listNodes()); });
		mesh.on("packet", onMeshPacket.bind(mgr));
	}
	//engine.close = function(){ this.mesh.close(); return true; }

	const rpcMethods = ["createCollection", "dropCollection", "_insertDocuments", "_updateDocuments", "_replaceDocuments", "_deleteDocuments", ];
	rpcMethods.forEach(fName => { engine[fName] = function(){ console.log(`[#CRDT engine] ${fName} подмешан успешно.`); 
		ClusterUpd(this.mesh, fName, args); return ram[fName].apply(this, arguments); }; });

	return engine; } module.exports=CreateEngine();
	
function onMeshPacket(socket, msg){ let mgr=this; console.log("[Full-Mesh Srv]["+mgr.mesh.name+"]: mesh.on(\"packet\"): ", msg); return;
	if(msg.cmd==="RPCUpd"){ RpcExec(mgr, msg.op, msg.args); sendMsg(socket, {cmd:"response", reqid:msg.reqid, test:"resp"}); }
}

function ClusterUpd(mesh, op, args){ mesh.broadcast({ cmd:"RPCUpd", op, args}); }

function RpcExec(mgr, cmd, args){ return mgr[cmd](...args); }

let bindData={ host:"127.0.0.1", port: 13210 };
//let bindData={ host:"127.0.0.1", port: 13211 };
let peers = [
	{ host:"127.0.0.1", port: 13210 },
	//{ host:"127.0.0.1", port: 13211 },
];
	
// let tmgr = CreateEngine();
// tmgr.connection={host:bindData.host, port: bindData.port, key: __dirname+"/private.key", cert: __dirname+"/public.crt", tlsAllowInvalidCertificates: true };
// tmgr.connect();
	

