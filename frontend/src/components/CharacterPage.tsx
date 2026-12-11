import { useEffect, useState } from "react"
import { ItemSlot } from "./ItemSlot";
import type { Character } from "../models/Character";
import type { InventoryItem } from "../models/InventoryItem";
import type { Item } from "../models/Item";
import { SLOT_TYPES, type SlotType } from "../models/SlotType";
import "./CharacterPage.css";
import { getCharacter, generateItem, deleteItem, equipItem, inventoryMove } from "../service/api";
import { useParams } from "react-router-dom";
import { Inventory } from "./Inventory";
import { itemTypeToImage } from "../utils/ItemTypeToImage";
import { itemTypeMatchesSlotType } from "../utils/SlotMapper";
import type { HoveredDropTarget } from "../models/HoveredDropTarget";
// import { EquippedItems } from "../utils/SlotMapper";


export function CharacterPage() {
    
    const { id } = useParams();
    const [character, setCharacter] = useState<Character | null>(null);
    const [loading, setLoading] = useState(true);

    const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
    const [equippedItems, setEquippedItems] = useState<Partial<Record<SlotType, string>>>({});
    const [itemsById, setItemsById] = useState<Record<string, Item>>({});

    const [hoveredDropTarget, setHoveredDropTarget] = useState<HoveredDropTarget|null>(null);

    const [mousePos, setMousePos] = useState({
        x: 0,
        y: 0
    });

    useEffect(() => {
        const handleMouseMove = (e: MouseEvent) => {
            setMousePos({
                x: e.clientX,
                y: e.clientY
            });
        };

        window.addEventListener("mousemove", handleMouseMove);

        return () =>
            window.removeEventListener("mousemove", handleMouseMove);
    }, []);

    useEffect(() => {

        if (character) {
            setEquippedItems(character.equippedItems);
        }
    }, [character]);

    useEffect(() => {

        if (character) {
            setInventoryItems(character.inventoryItems);
        }
    }, [character]);

    useEffect(() => {

        if (character) {
            setItemsById(character.itemsById);
        }

    }, [character]);

    // resets dragged item to null after mouseup
    useEffect(() => {
        
        const handleMouseUp = () => {
            setDraggedItem(null);
        };

        window.addEventListener("mouseup", handleMouseUp);

        return () => {
            window.removeEventListener("mouseup", handleMouseUp);
        }

    }, [])
    
    const [draggedItem, setDraggedItem] = useState<{
        itemId: string;
    } | null>(null);

    useEffect(() => {
        async function loadCharacter() {
            const data = await getCharacter(String(id));
            console.log(data);
            setCharacter(data);
            setLoading(false);
        }
        loadCharacter();
    }, [id]);
    
    if (loading) {
        return <div>Loading character...</div>;
    }

    if (!character) {
        return <div>No character found</div>;
    }

    const helmId = equippedItems.helm;
    const amuletId = equippedItems.amulet;
    const weaponId = equippedItems.weapon;
    const chestId = equippedItems.chest;
    const shieldId = equippedItems.shield;
    const glovesId = equippedItems.gloves;
    const ringRightId = equippedItems["ring-right"];
    const beltId = equippedItems.belt;
    const ringLeftId = equippedItems["ring-left"];
    const bootsId = equippedItems.boots;
    // const pantsId = equippedItems.pants;
    const newItemId = equippedItems["new-item"];
    const deleteItemId = equippedItems["delete-item"];

    const handleGenerateItem = async () => {

        try {
            
            const newItem = await generateItem(character.id);
            console.log(newItem);
            const oldGeneratedItemId = equippedItems[SLOT_TYPES.NEW_ITEM];

            // update the items by id
            setItemsById(prevItemsById => {
                
                const updated = {...prevItemsById}
                
                // remove the old generated item if it exists
                if (oldGeneratedItemId) {
                    // console.log("Deleted", updated[oldGeneratedItemId].name);
                    delete updated[oldGeneratedItemId];
                    
                }
                
                updated[newItem.id] = newItem;
                // console.log(updated);

                return updated;
            });
            
            // update the equipped items
            setEquippedItems(prevEquipped => ({
                ...prevEquipped,
                [SLOT_TYPES.NEW_ITEM]: newItem.id
            }));

        } catch (err: any) {
            // console.error(err);
        }

    };

    const handleDeleteItem = async () => {

        if (deleteItemId) {
            const updatedCharacter = await deleteItem(character.id, deleteItemId);
            setItemsById(updatedCharacter.itemsById);
            setEquippedItems(updatedCharacter.equippedItems);
        }
    }

    const itemSlotDrop = async (itemId:string, slotType:string) => {
    
        const movedItem = itemsById[itemId];

        if (!movedItem) return;

        // check if the slot is already occupied
        if (equippedItems[slotType as SlotType] != null) {
            // console.log("Occupied");
            return;
        }

        // console.log(movedItem.type, slotType);

        if (!itemTypeMatchesSlotType(movedItem.type, slotType)) {
            return;
        }

        setEquippedItems(prevEquipped => {

            const updated = { ...prevEquipped };

            // case 1 - check if it's already equipped - slot to slot
            for (const slot in updated) {
                if (updated[slot as SlotType] === movedItem.id) {
                    // console.log("Currently equipped");
                    delete updated[slot as SlotType];
                }
            }

            // case 2 - check if it's in the inventory - inv to slot
            setInventoryItems(prev => {

                return prev.filter(
                    item => item.id !== movedItem.id
                );
            
            });

            updated[slotType as SlotType] = movedItem.id;
            
            return updated;

        });

        // console.log(movedItem.id, slotType);
        try {
            const updatedCharacter = await equipItem(character.id, movedItem.id, slotType);
            setCharacter(updatedCharacter);
        } catch (errData: any) {
            // console.log(errData);
            const freshCharacter = await getCharacter(character.id);
            setCharacter(freshCharacter);
        }

    }

    const inventoryDrop = async(item:InventoryItem, x: number, y:number, itemId:string) => {
        
        setInventoryItems(prev => {

            const existingItem = prev.find(
                item => item.id === itemId
            );

            if (existingItem) {
                
                return prev.map(item => {

                    if (item.id !== itemId) {
                        return item;
                    }

                    return {
                        ...item,
                        x: x,
                        y: y
                    };

                });
            }

            setEquippedItems(prevEquipped => {

                const updated = { ...prevEquipped };

                for (const slot in updated) {
                    // console.log("Looping through slots");
                    if (updated[slot as SlotType] === itemId) {
                        delete updated[slot as SlotType];
                        // console.log("Found dragged item with slot", slot);
                        break;
                    }
                }
                
                // console.log(updated.size);

                return updated;

            });

            return [
                ...prev,
                {
                    id: itemId,
                    x,
                    y,
                    width:item.width,
                    height:item.height
                }
            ]

        });

        try {
            const updatedCharacter = await inventoryMove(character.id, itemId, x, y);
            setCharacter(updatedCharacter);
        } catch (errData:any) {
            // console.log(errData);
            const freshCharacter = await getCharacter(character.id);
            setCharacter(freshCharacter);
        }

    }

    return (
        
        // console.log("RENDER INVENTORY", draggedItem);
        <>
            {draggedItem && (
                
                <img
                    src={itemTypeToImage[itemsById[draggedItem.itemId].type]}
                    className={`drag-preview item-image--${itemsById[draggedItem.itemId].type.toLowerCase()}`}
                    style={{
                        left: mousePos.x - 10,
                        top: mousePos.y - 10
                    }}
                    alt=""
                ></img>
            )}


            <div className="character-page">
                <div className="character-layout">
                    <div className="character-stats">
                        <div className="stat-row stat-row--name">{character.name}</div>
                        <div className="stat-row">Level: {character.level}</div>
                        <div className="stat-row">Experience: {character.experience}</div>
                        <div className="stat-row">Damage: {character.damage}</div>
                        <div className="stat-row">Health: {character.health}</div>
                        <div className="stat-row">Defense: {character.defence}</div>
                        <div className="stat-row stat-row--cold">Cold Resistance: {character.coldResistance}</div>
                        <div className="stat-row stat-row--fire">Fire Resistance: {character.fireResistance}</div>
                        <div className="stat-row stat-row--lightning">Lightning Resistance: {character.lightningResistance}</div>
                        <div className="stat-row stat-row--magic">Magic Resistance: {character.magicResistance}</div>
                        <div className="stat-row stat-row--poison">Poison Resistance: {character.poisonResistance}</div>
                    </div>
                    
                    <div>
                        <div className="gear-grid">
                            {/* <h3>Equipment</h3> */}
                            <ItemSlot slotType="helm" item={helmId !== undefined ? itemsById[helmId]: undefined} 
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                            equippedItems={equippedItems} itemsById={itemsById}
                            hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}/>
                            <ItemSlot slotType="amulet" item={amuletId !== undefined ? itemsById[amuletId]: undefined}
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                            equippedItems={equippedItems} itemsById={itemsById}
                            hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}/>
                            <ItemSlot slotType="weapon" item={weaponId !== undefined ? itemsById[weaponId]: undefined}
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                            equippedItems={equippedItems} itemsById={itemsById}
                            hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}/>
                            <ItemSlot slotType="chest" item={chestId !== undefined ? itemsById[chestId]: undefined}
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                            equippedItems={equippedItems} itemsById={itemsById}
                            hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}/>
                            <ItemSlot slotType="shield" item={shieldId !== undefined ? itemsById[shieldId]: undefined}
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                            equippedItems={equippedItems} itemsById={itemsById}
                            hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}/>
                            <ItemSlot slotType="gloves" item={glovesId !== undefined ? itemsById[glovesId]: undefined}
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                            equippedItems={equippedItems} itemsById={itemsById}
                            hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}/>
                            <ItemSlot slotType="ring-right" item={ringRightId !== undefined ? itemsById[ringRightId]: undefined}
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                            equippedItems={equippedItems} itemsById={itemsById}
                            hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}/>
                            <ItemSlot slotType="belt" item={beltId !== undefined ? itemsById[beltId]: undefined}
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                            equippedItems={equippedItems} itemsById={itemsById}
                            hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}/>
                            <ItemSlot slotType="ring-left" item={ringLeftId !== undefined ? itemsById[ringLeftId]: undefined}
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                            equippedItems={equippedItems} itemsById={itemsById}
                            hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}/>
                            <ItemSlot slotType="boots"  item={bootsId !== undefined ? itemsById[bootsId]: undefined} 
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                            equippedItems={equippedItems} itemsById={itemsById}
                            hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}/>
                            {/* <ItemSlot slotType="pants" item={pantsId !== undefined ? character.itemsById[pantsId]: undefined}/> */}
                        </div>
                            <Inventory cols={10} rows={5} itemsById={itemsById} 
                            inventoryItems={inventoryItems} equippedItems={equippedItems} 
                            draggedItem={draggedItem} setDraggedItem={setDraggedItem}
                            inventoryDrop={inventoryDrop} hoveredDropTarget={hoveredDropTarget}
                            setHoveredDropTarget={setHoveredDropTarget}></Inventory>
                    </div>

                    <div className="item-manipulation-grid">
                        <ItemSlot slotType ="new-item" item={newItemId !== undefined ? itemsById[newItemId]: undefined}
                        draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                        equippedItems={equippedItems} itemsById={itemsById}
                        hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}></ItemSlot>
                        <ItemSlot slotType ="delete-item" item={deleteItemId !== undefined ? itemsById[deleteItemId]: undefined}
                        draggedItem={draggedItem} setDraggedItem={setDraggedItem} itemSlotDrop={itemSlotDrop}
                        equippedItems={equippedItems} itemsById={itemsById}
                        hoveredDropTarget={hoveredDropTarget} setHoveredDropTarget={setHoveredDropTarget}></ItemSlot>
                        <button onClick={handleGenerateItem}>Generate Item</button>
                        <button onClick={handleDeleteItem}>Delete Item</button>
                    </div>
                
                    
                </div>
                <hr></hr>
                <div>
                </div>
                
            </div>
        </>
            
    )

}

