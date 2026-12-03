// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./MintoraCollection.sol";

/**
 * Creates creator-owned Mintora ERC-721 collections.
 * One Factory deployment can create many independent collections.
 * This starter Factory is not audited. Review source and deployment bytecode
 * before using it with valuable assets on Ethereum Mainnet.
 */
contract MintoraFactory {
    address[] public collections;
    mapping(address => address[]) private _creatorCollections;

    event CollectionCreated(
        address indexed creator,
        address indexed collection,
        string name,
        string symbol
    );

    function createCollection(string calldata name, string calldata symbol)
        external
        returns (address collection)
    {
        require(bytes(name).length > 0 && bytes(name).length <= 100, "Mintora: invalid name");
        require(bytes(symbol).length > 0 && bytes(symbol).length <= 12, "Mintora: invalid symbol");

        MintoraCollection deployed = new MintoraCollection(name, symbol, msg.sender);
        collection = address(deployed);
        collections.push(collection);
        _creatorCollections[msg.sender].push(collection);
        emit CollectionCreated(msg.sender, collection, name, symbol);
    }

    function collectionCount() external view returns (uint256) {
        return collections.length;
    }

    function creatorCollectionCount(address creator) external view returns (uint256) {
        return _creatorCollections[creator].length;
    }

    function creatorCollectionAt(address creator, uint256 index) external view returns (address) {
        return _creatorCollections[creator][index];
    }
}
