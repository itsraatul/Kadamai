const { ethers } = require("ethers");
const { contractABI, contractAddress } = require("./contract");

// Set up a provider to connect to the Sepolia network using the RPC URL from .env
const provider = new ethers.JsonRpcProvider(process.env.SEPOLIA_RPC_URL);

// Create a signer instance using your private key from .env to sign transactions
const signer = new ethers.Wallet(process.env.PRIVATE_KEY, provider);

// Create the main contract instance that our application will interact with
const kadamaiContract = new ethers.Contract(contractAddress, contractABI, signer);

console.log("Ethers.js service initialized. Connected to contract at:", contractAddress);

module.exports = { kadamaiContract, provider, signer };