// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// Educational single milestone. Unaudited. Local tests only.
contract Milestone {
    enum State { Funded, Submitted, Disputed, Closed }
    State public state;
    address public immutable buyer;
    address public immutable maker;
    address public immutable judge;
    uint256 public immutable budget;
    uint256 public immutable due;
    uint256 public reviewEnd;
    bytes32 public evidence;
    mapping(address => uint256) public credit;
    event Submitted(bytes32 indexed digest, uint256 reviewEnd);
    event Disputed(address indexed by);
    event Settled(uint256 makerAmount, uint256 buyerAmount);
    event Withdrawn(address indexed recipient, uint256 amount);

    constructor(address worker, address arbiter, uint256 deadline) payable {
        require(msg.value > 0 && deadline > block.timestamp, "terms");
        require(worker != address(0) && arbiter != address(0) &&
            worker != arbiter && msg.sender != worker && msg.sender != arbiter, "roles");
        buyer = msg.sender;
        maker = worker;
        judge = arbiter;
        budget = msg.value;
        due = deadline;
    }
    function submit(bytes32 digest) external {
        require(msg.sender == maker && state == State.Funded && block.timestamp < due, "submit");
        require(digest != bytes32(0), "empty");
        evidence = digest;
        reviewEnd = block.timestamp + 3 days;
        state = State.Submitted;
        emit Submitted(digest, reviewEnd);
    }
    function approve() external {
        require(msg.sender == buyer && state == State.Submitted, "approve");
        settle(budget);
    }
    function dispute() external {
        require(msg.sender == buyer && state == State.Submitted && block.timestamp < reviewEnd, "dispute");
        state = State.Disputed;
        emit Disputed(msg.sender);
    }
    function resolve(uint256 makerAmount) external {
        require(msg.sender == judge && state == State.Disputed && makerAmount <= budget, "resolve");
        settle(makerAmount);
    }
    function expire() external {
        if (state == State.Funded && block.timestamp >= due) settle(0);
        else if (state == State.Submitted && block.timestamp >= reviewEnd) settle(budget);
        else revert("not expired");
    }
    function settle(uint256 amount) private {
        state = State.Closed;
        credit[maker] = amount;
        credit[buyer] = budget - amount;
        emit Settled(amount, budget - amount);
    }
    function withdraw() external {
        uint256 amount = credit[msg.sender];
        require(amount > 0, "no credit");
        credit[msg.sender] = 0;
        (bool ok,) = payable(msg.sender).call{value: amount}("");
        require(ok, "transfer");
        emit Withdrawn(msg.sender, amount);
    }
}
