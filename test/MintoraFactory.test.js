import { expect } from "chai";
import hre from "hardhat";

const { ethers } = hre;

describe("MintoraFactory and MintoraCollection (fee-free validation mode)", function () {
  async function deployFactory() {
    const [creator, other, recipient] = await ethers.getSigners();
    const Factory = await ethers.getContractFactory("MintoraFactory");
    const factory = await Factory.deploy();
    await factory.waitForDeployment();
    return { factory, creator, other, recipient };
  }

  it("creates a creator-owned collection and records it", async function () {
    const { factory, creator } = await deployFactory();
    await expect(factory.connect(creator).createCollection("Test Art", "TART"))
      .to.emit(factory, "CollectionCreated");
    expect(await factory.collectionCount()).to.equal(1n);
    expect(await factory.creatorCollectionCount(creator.address)).to.equal(1n);
    const address = await factory.creatorCollectionAt(creator.address, 0);
    const collection = await ethers.getContractAt("MintoraCollection", address);
    expect(await collection.name()).to.equal("Test Art");
    expect(await collection.symbol()).to.equal("TART");
    expect(await collection.owner()).to.equal(creator.address);
  });

  it("allows creator to mint with no platform fee", async function () {
    const { factory, creator, recipient } = await deployFactory();
    await factory.connect(creator).createCollection("Free Test", "FREE");
    const address = await factory.creatorCollectionAt(creator.address, 0);
    const collection = await ethers.getContractAt("MintoraCollection", address);
    await expect(collection.connect(creator).safeMint(recipient.address, "ipfs://metadata"))
      .to.emit(collection, "Transfer")
      .withArgs(ethers.ZeroAddress, recipient.address, 1n);
    expect(await collection.ownerOf(1n)).to.equal(recipient.address);
    expect(await collection.tokenURI(1n)).to.equal("ipfs://metadata");
  });

  it("rejects minting from a non-creator and invalid collection inputs", async function () {
    const { factory, creator, other, recipient } = await deployFactory();
    await factory.connect(creator).createCollection("Private", "PRIV");
    const address = await factory.creatorCollectionAt(creator.address, 0);
    const collection = await ethers.getContractAt("MintoraCollection", address);
    await expect(collection.connect(other).safeMint(recipient.address, "ipfs://metadata"))
      .to.be.revertedWith("Mintora: creator only");
    await expect(factory.connect(creator).createCollection("", "BAD"))
      .to.be.revertedWith("Mintora: invalid name");
  });
});
