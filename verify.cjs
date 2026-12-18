// From an isolated directory with Milestone.sol install solc@0.8.30 ganache@7 ethers@6
const fs=require('fs'),solc=require('solc'),{ethers:E}=require('ethers'),ganache=require('ganache'),assert=require('node:assert/strict');
(async()=>{
const input={language:'Solidity',sources:{'Milestone.sol':{content:fs.readFileSync(__dirname+'/Milestone.sol','utf8')}},settings:{evmVersion:'shanghai',outputSelection:{'*':{'*':['abi','evm.bytecode.object']}}}};
const out=JSON.parse(solc.compile(JSON.stringify(input)));
if(out.errors?.some(e=>e.severity==='error'))throw Error(JSON.stringify(out.errors));
const c=out.contracts['Milestone.sol'].Milestone;
const chain=ganache.provider({logging:{quiet:true}}),p=new E.BrowserProvider(chain,undefined,{cacheTimeout:-1});
p.pollingInterval=50;
const [b,m,j]=await Promise.all([0,1,2].map(i=>p.getSigner(i)));
const factory=new E.ContractFactory(c.abi,c.evm.bytecode.object,b);
async function deploy(){let x=await factory.deploy(m.address,j.address,(await p.getBlock('latest')).timestamp+3600,{value:1000n});await x.waitForDeployment();return x}
async function jump(s){await p.send('evm_increaseTime',[s]);await p.send('evm_mine',[])}
const run=async tx=>await(await tx).wait(),digest=E.id('file');
for(let scenario of ['approval','dispute','late','silence']){
 const x=await deploy();
 await assert.rejects(x.submit.staticCall(digest));
 await assert.rejects(x.expire.staticCall());
 if(scenario==='late'){await jump(3700);await run(x.expire())}
 else{
 await run(x.connect(m).submit(digest));
 if(scenario==='approval')await run(x.approve());
 if(scenario==='dispute'){
 await run(x.dispute());await assert.rejects(x.resolve.staticCall(600));
 await assert.rejects(x.connect(j).resolve.staticCall(1001));await run(x.connect(j).resolve(600))}
 if(scenario==='silence'){await jump(259201);await run(x.expire())}
 }
 const part=scenario==='late'?0n:scenario==='dispute'?600n:1000n;
 assert.equal(await x.state(),3n);assert.equal(await x.credit(m.address),part);assert.equal(await x.credit(b.address),1000n-part);
 await assert.rejects(x.approve.staticCall());
 for(const a of [b,m]){if(await x.credit(a.address))await run(x.connect(a).withdraw());await assert.rejects(x.connect(a).withdraw.staticCall())}
 assert.equal(await p.getBalance(await x.getAddress()),0n);
 console.log('PASS',scenario)
}
await chain.disconnect()
})().catch(e=>{console.error(e);process.exitCode=1})
