const dgram = require('dgram'); const net = require('net'); const os = require('os');const Raft = require('raft');
//Алгоритмы распределенного консенсуса: Raft, Paxos, Zab (Zookeeper Atomic Broadcast), PBFT (Practical Byzantine Fault Tolerance), Tendermint
//Алгоритмы распределенного консенсуса без лидера: CRDTs, Gossip, Dynamo-Style Consistency(Apache Cassandra, Amazon DynamoDB)
//Слой сетевого взаимодействия: Full-Mesh, DHT, etc. //Протокол Weaviate?

function isLoopTermGreater(term1, term2){ return ((term2 - term1) | 0) > 0; } //Serial Number Arithmetic
function TermIncrement(oldTerm){ return (oldTerm+1) >>> 0; }

//console.log(isTermGreater(4294967295, 0));

// Функция для получения локального IP-адреса
function getLocalIp() {
    const interfaces = os.networkInterfaces();
    for (let name of Object.keys(interfaces)) {
        for (let iface of interfaces[name]) {
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return '127.0.0.1';
}

const peers = [
    { id: '1', pid:0, ip: getLocalIp(), port: 3001 },
    { id: '2', pid:0, ip: getLocalIp(), port: 3002 },
    { id: '3', pid:0, ip: getLocalIp(), port: 3003 },
];

// Настройки
const BROADCAST_PORT = 41234;
const BROADCAST_INTERVAL = 5000;
const TCP_PORT = 3000 + (process.pid % 1000);

// Получаем уникальный идентификатор ноды на основе IP-адреса и PID
const localIp = getLocalIp();
const nodeId = `${localIp}-${process.pid}`;
const peers = new Map();

// Функция для отправки UDP-широковещательных сообщений
function sendBroadcast() {
    const message = Buffer.from(nodeId);
    const client = dgram.createSocket('udp4');
    client.bind(() => {
        client.setBroadcast(true);
        client.send(message, 0, message.length, BROADCAST_PORT, '255.255.255.255', () => {
            client.close();
        });
    });
}

// Функция для обработки входящих UDP-сообщений
function handleIncomingMessage(msg, rinfo) {
    const peerId = msg.toString();
    if (peerId !== nodeId && !peers.has(peerId)) {
        peers.set(peerId, { host: rinfo.address, port: TCP_PORT });
        console.log(`Discovered peer: ${peerId}`);
    }
}

// Инициализация UDP-сервера для приема сообщений
const udpServer = dgram.createSocket('udp4');
udpServer.on('message', handleIncomingMessage);
udpServer.bind(BROADCAST_PORT);

// Периодическая отправка широковещательных сообщений
setInterval(sendBroadcast, BROADCAST_INTERVAL);

// Инициализация узла Рафта
const raft = new Raft({
    id: nodeId,
    peers: [], // Пиры будут динамически обнаруживаться
    log: new Raft.Log(),
    stateMachine: new Raft.StateMachine({
        apply: function(command, callback) {
            if (command.type === 'INCREMENT') {
                this.state.counter = (this.state.counter || 0) + 1;
            }
            callback();
        }
    })
});

// Сервер для обработки запросов
const server = net.createServer((socket) => {
    socket.on('data', (data) => {
        const message = data.toString();

        if (message === 'GET') {
            socket.write(raft.stateMachine.state.counter.toString());
        } else if (message === 'INCREMENT') {
            raft.command({ type: 'INCREMENT' }, (err) => {
                if (err) {
                    socket.write('ERROR');
                } else {
                    socket.write(raft.stateMachine.state.counter.toString());
                }
            });
        }
    });
});

server.listen(TCP_PORT, '0.0.0.0', () => {
    console.log(`Node ${nodeId} listening on port ${TCP_PORT}`);
});
