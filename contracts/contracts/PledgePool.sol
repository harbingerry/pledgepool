// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract PledgePool {
    struct Campaign {
        address creator;
        string title;
        string description;
        uint256 goal;
        uint256 raised;
        uint256 deadline;
        bool withdrawn;
        uint256 createdAt;
    }

    Campaign[] public campaigns;
    mapping(uint256 => mapping(address => uint256)) public pledges;
    mapping(address => uint256[]) private myBacked;
    mapping(address => uint256[]) private myCreated;

    function create(string calldata title, string calldata description, uint256 goal, uint256 durationDays) external returns (uint256) {
        require(goal > 0, "Goal required");
        uint256 id = campaigns.length;
        campaigns.push(Campaign(msg.sender, title, description, goal, 0, block.timestamp + durationDays * 1 days, false, block.timestamp));
        myCreated[msg.sender].push(id);
        return id;
    }

    function pledge(uint256 id) external payable {
        Campaign storage c = campaigns[id];
        require(block.timestamp < c.deadline, "Ended");
        require(msg.value > 0, "Amount required");
        pledges[id][msg.sender] += msg.value;
        c.raised += msg.value;
        myBacked[msg.sender].push(id);
    }

    function withdraw(uint256 id) external {
        Campaign storage c = campaigns[id];
        require(c.creator == msg.sender, "Not creator");
        require(c.raised >= c.goal, "Goal not met");
        require(!c.withdrawn, "Already withdrawn");
        c.withdrawn = true;
        payable(msg.sender).transfer(c.raised);
    }

    function refund(uint256 id) external {
        Campaign storage c = campaigns[id];
        require(block.timestamp >= c.deadline, "Not ended");
        require(c.raised < c.goal, "Goal was met");
        uint256 amount = pledges[id][msg.sender];
        require(amount > 0, "Nothing to refund");
        pledges[id][msg.sender] = 0;
        payable(msg.sender).transfer(amount);
    }

    function getCampaign(uint256 id) external view returns (Campaign memory) { return campaigns[id]; }
    function getMyBacked() external view returns (uint256[] memory) { return myBacked[msg.sender]; }
    function getMyCreated() external view returns (uint256[] memory) { return myCreated[msg.sender]; }
    function totalCampaigns() external view returns (uint256) { return campaigns.length; }
}
