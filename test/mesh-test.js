const Mesh = require("../lib/full-mesh.js");

const mesh = new Mesh(); mesh.opts.tls=false;

mesh.addNode(); 

(async function(){ 
	await mesh.connect(); 
	console.log("[mesh-test]", mesh.ListNodes());
})();

process.on('unhandledRejection', function(reason, promise){ // обработка ошибок промисов
	console.error('[Promise] UnhandledRejection at:', promise); });
	
process.on('uncaughtException', function(err, origin){ // обработка JS исключений
	console.error('[Error] UncaughtException at:', err); console.error(' - Origin:', origin); });