// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title Kadamai
 * @dev A milestone-based escrow contract to facilitate trustless transactions.
 */
contract Kadamai {
    // The owner of the contract, who will act as the oracle/admin
    address public owner;

    // A counter to give each new escrow a unique ID
    uint256 private escrowCounter;

    // An enum to represent the possible states of an escrow
    enum EscrowState {
        Created, // Escrow initiated, waiting for buyer's funds
        Funded, // Buyer has deposited the full amount
        InProgress, // At least one milestone has been paid out
        Completed, // All milestones are paid out, escrow is finished
        Disputed // An issue has been raised (future feature)
    }

    // A struct to hold all the details of a single escrow
    struct Escrow {
        address payable buyer;
        address payable seller;
        uint256 totalAmount;
        uint256 amountPaid;
        uint256 currentMilestone;
        uint256[] milestonePayouts; // Array of percentages [20, 40, 40]
        EscrowState state;
    }

    // A mapping to store all escrows by their ID
    mapping(uint256 => Escrow) public escrows;

    // Events to notify our backend when important actions happen
    event EscrowCreated(uint256 indexed escrowId, address indexed buyer, address indexed seller, uint256 totalAmount);
    event FundsDeposited(uint256 indexed escrowId, uint256 amount);
    event MilestoneReleased(uint256 indexed escrowId, uint256 amount, uint256 milestone);
    event EscrowCompleted(uint256 indexed escrowId);

    // Modifier to restrict a function to be called only by the owner
    modifier onlyOwner() {
        require(msg.sender == owner, "Only the owner can call this function");
        _;
    }

    // The constructor runs once when the contract is deployed
    constructor() {
        owner = msg.sender; // The deployer's address becomes the owner
        escrowCounter = 0;
    }

    /**
     * @dev Creates a new escrow agreement.
     * @param _buyer The address of the buyer.
     * @param _seller The address of the seller.
     * @param _payouts An array of percentages for each milestone (e.g., [20, 40, 40]).
     */
    function createEscrow(address payable _buyer, address payable _seller, uint256[] memory _payouts) public onlyOwner {
        // Payout percentages must sum to 100
        uint256 totalPercentage = 0;
        for (uint i = 0; i < _payouts.length; i++) {
            totalPercentage += _payouts[i];
        }
        require(totalPercentage == 100, "Milestone percentages must sum to 100");

        escrowCounter++;
        uint256 newEscrowId = escrowCounter;

        escrows[newEscrowId] = Escrow({
            buyer: _buyer,
            seller: _seller,
            totalAmount: 0, // Will be set when buyer deposits
            amountPaid: 0,
            currentMilestone: 0,
            milestonePayouts: _payouts,
            state: EscrowState.Created
        });

        emit EscrowCreated(newEscrowId, _buyer, _seller, 0);
    }

    /**
     * @dev The buyer deposits the full amount for an escrow.
     * @param _escrowId The ID of the escrow to fund.
     */
    function depositFunds(uint256 _escrowId) public payable {
        Escrow storage currentEscrow = escrows[_escrowId];
        require(msg.sender == currentEscrow.buyer, "Only the buyer can deposit funds");
        require(currentEscrow.state == EscrowState.Created, "Escrow is not in the Created state");

        currentEscrow.totalAmount = msg.value;
        currentEscrow.state = EscrowState.Funded;

        emit FundsDeposited(_escrowId, msg.value);
    }

    /**
     * @dev The owner/oracle confirms a milestone is complete and releases payment.
     * @param _escrowId The ID of the escrow.
     */
    function releaseMilestonePayment(uint256 _escrowId) public onlyOwner {
        Escrow storage currentEscrow = escrows[_escrowId];
        require(currentEscrow.state == EscrowState.Funded || currentEscrow.state == EscrowState.InProgress, "Escrow is not in a fund-releasable state");
        require(currentEscrow.currentMilestone < currentEscrow.milestonePayouts.length, "All milestones have been completed");

        uint256 milestoneIndex = currentEscrow.currentMilestone;
        uint256 payoutPercentage = currentEscrow.milestonePayouts[milestoneIndex];
        uint256 payoutAmount = (currentEscrow.totalAmount * payoutPercentage) / 100;

        currentEscrow.amountPaid += payoutAmount;
        currentEscrow.currentMilestone++;
        currentEscrow.state = EscrowState.InProgress;

        // Check if this was the final milestone
        if (currentEscrow.currentMilestone == currentEscrow.milestonePayouts.length) {
            currentEscrow.state = EscrowState.Completed;
            emit EscrowCompleted(_escrowId);
        }

        // Send the funds to the seller
        (bool success, ) = currentEscrow.seller.call{value: payoutAmount}("");
        require(success, "Failed to send funds");

        emit MilestoneReleased(_escrowId, payoutAmount, milestoneIndex + 1);
    }
}