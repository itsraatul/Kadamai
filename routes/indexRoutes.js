const express = require('express');
const router = express.Router();
const { kadamaiContract } = require('../utils/ethers'); // Import our contract instance

// This handles the GET request for the homepage ('/')
router.get('/', async (req, res) => {
  try {
    // Call a read-only function from the smart contract to test the connection
    const contractOwner = await kadamaiContract.owner();

    res.render('index', {
      title: 'Welcome to Kadamai',
      owner: contractOwner // Pass the owner's address to the view
    });

  } catch (error) {
    console.error("Error fetching contract owner:", error);
    res.status(500).send("Error connecting to the blockchain.");
  }
});

module.exports = router;